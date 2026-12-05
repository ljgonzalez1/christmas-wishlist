import { TUNING } from '#shared/config/tuning'
import type { RegistrationTicket } from '#shared/contracts/account'
import { VERIFICATION_RESEND_SECONDS, VERIFICATION_TTL_MINUTES } from '#shared/constants/limits'
import { isLocaleCode, type LocaleCode } from '#shared/i18n/locale-codes'
import type { UserStatus } from '#shared/constants/statuses'
import type { RegistrationComplete } from '#shared/validation/auth'
import type { RequestOrigin } from '#server/core/http/request-origin'
import { getDatabase } from '#server/core/database/connection'
import { AppError, BadRequestError, ConflictError, ForbiddenError } from '#server/core/errors/app-errors'
import { isUniqueViolation } from '#server/core/errors/database-errors'
import { claimCooldown } from '#server/core/security/cooldown'
import { hashPassword } from '#server/core/security/password-hashing'
import { signPurposeToken, verifyPurposeToken } from '#server/core/security/purpose-token'
import { areSecretsEqual, createPublicId, createRandomToken, createVerificationCode, hashToken } from '#server/core/security/tokens'
import { findAccountByEmail, findAccountById, insertAccount } from '../accounts/account-repository'
import type { Account } from '../accounts/account-types'
import { assertAdmissible, assertUsableAvatar } from './registration-admission'
import type { AuditActor } from '../audit/audit-actions'
import { recordAudit } from '../audit/audit-service'
import { buildAddressRecipient, buildAccountRecipient, selectMailLocale } from '../mail/mail-recipients'
import { queueMail } from '../mail/mail-sender'
import { buildAlreadyRegisteredMail, buildRequestReceivedMail, buildVerificationMail } from '../mail/messages/account-mails'
import { replaceAvatar, updateAccountProfile, type AvatarUpload } from '../profile/profile-service'
import { assignDefaultAvatarSafely } from '../images/default-avatar'
import { getSiteSettings } from '../settings/site-settings-service'
import { notifyAdminOfRequest } from './account-review-service'
import { markAccepted } from '../invitations/invitation-repository'
import {
  countFailedAttempt, expireOpenVerifications, findLatestOpenVerification, findOpenVerificationByToken, findVerifiedVerification,
  insertVerification, markConsumed, markVerified, type VerificationRecord,
} from './verification-repository'

const MAX_CODE_ATTEMPTS = TUNING.registration.MAX_CODE_ATTEMPTS
const REGISTRATION_TICKET_SECONDS = TUNING.registration.REGISTRATION_TICKET_SECONDS

export interface RegistrationStart {
  email: string
  instanceId: string
  /** Honeypot: only bots fill it */
  website?: string
  locale: LocaleCode
}

/** How the person proves the address: the code typed in the form, or the link from the same e-mail. */
export type EmailProof = { email: string, code: string } | { token: string }

/** Only "open" and "request" let people sign up by themselves ("admin": only the admin creates accounts). */
export async function assertRegistrationOpen(): Promise<void> {
  if ((await getSiteSettings()).registrationMode === 'admin') throw new ForbiddenError('errors.registrationClosed')
}

async function sendVerification(input: RegistrationStart): Promise<void> {
  const code = createVerificationCode()
  const token = createRandomToken()
  await getDatabase().begin(async (transaction) => {
    await expireOpenVerifications(transaction, input.email)
    await insertVerification(transaction, {
      id: crypto.randomUUID(), email: input.email, codeHash: hashToken(`${input.email}:${code}`), tokenHash: hashToken(token),
      instanceId: input.instanceId, locale: input.locale, lifetimeMinutes: VERIFICATION_TTL_MINUTES, proven: true,
    })
  })
  // Queued: an SMTP server that answers slowly (or not at all) never holds the person's page; failures still reach
  // the mail log and the admin's alerts
  queueMail(buildVerificationMail(buildAddressRecipient(input.email, null, input.locale), code, token))
}

/** Without e-mail codes (admin setting) the address is accepted as typed: the ticket comes back at once. */
async function issueUnverifiedTicket(input: RegistrationStart): Promise<RegistrationTicket> {
  const verificationId = crypto.randomUUID()
  await getDatabase().begin(async (transaction) => {
    await expireOpenVerifications(transaction, input.email)
    await insertVerification(transaction, {
      id: verificationId, email: input.email, codeHash: hashToken(createRandomToken()), tokenHash: hashToken(createRandomToken()),
      instanceId: input.instanceId, locale: input.locale, lifetimeMinutes: VERIFICATION_TTL_MINUTES, proven: false,
    })
    await markVerified(transaction, verificationId)
  })
  const registrationToken = await signPurposeToken('registration', { email: input.email, verificationId }, REGISTRATION_TICKET_SECONDS)
  return { email: input.email, registrationToken }
}

/**
 * Step 1: a code and a link go to the address (one e-mail every 2 minutes per address and per page; a new code
 * replaces the previous one). The answer is
 * always the same, so it never reveals whether the address already has an account. When the admin switched codes
 * off, the ticket for step 3 is returned directly (null otherwise).
 */
export async function startRegistration(input: RegistrationStart): Promise<RegistrationTicket | null> {
  await assertRegistrationOpen()
  if (input.website) return null
  if (!(await getSiteSettings()).requireEmailCode) return await issueUnverifiedTicket(input)
  await claimCooldown([`verify:email:${input.email}`, `verify:instance:${input.instanceId}`], VERIFICATION_RESEND_SECONDS)
  const existing = await findAccountByEmail(getDatabase(), input.email)
  if (!existing) {
    await sendVerification(input)
    return null
  }
  if (existing.status !== 'blocked' && existing.role !== 'admin') queueMail(buildAlreadyRegisteredMail(buildAccountRecipient(existing)))
  return null
}

async function matchCode(email: string, code: string): Promise<VerificationRecord | null> {
  const latest = await findLatestOpenVerification(getDatabase(), email)
  if (!latest) return null
  if (latest.attempts >= MAX_CODE_ATTEMPTS) throw new AppError(429, 'errors.codeAttempts')
  if (areSecretsEqual(latest.codeHash, hashToken(`${email}:${code}`))) return latest
  await countFailedAttempt(getDatabase(), latest.id)
  return null
}

/**
 * Step 2: the code (at most a few attempts) or the link proves the address. Like signing in, checking the secret
 * also records the attempt; the answer is the ticket for step 3.
 */
export async function verifyRegistrationEmail(proof: EmailProof): Promise<RegistrationTicket> {
  const verification = 'token' in proof
    ? await findOpenVerificationByToken(getDatabase(), hashToken(proof.token))
    : await matchCode(proof.email, proof.code)
  if (!verification) throw new BadRequestError('errors.codeInvalid', { minutes: VERIFICATION_TTL_MINUTES })
  await markVerified(getDatabase(), verification.id)
  const registrationToken = await signPurposeToken('registration', { email: verification.email, verificationId: verification.id }, REGISTRATION_TICKET_SECONDS)
  return { email: verification.email, registrationToken }
}

/** The step-2 ticket's claims (16.9.0: and the invitation it came from). @throws BadRequestError when it expired or was tampered with. */
export async function readTicketClaims(registrationToken: string): Promise<{ email: string, verificationId: string, invitationId?: string }> {
  const claims = await verifyPurposeToken(registrationToken, 'registration')
  if (!claims) throw new BadRequestError('errors.verificationExpired')
  return claims
}

/** Everything the new account is made from (16.13.1: one request instead of six positional arguments). */
interface NewAccountRequest {
  input: RegistrationComplete
  email: string
  verificationId: string
  fallbackLocale: LocaleCode
  isApproved: boolean
  invitationId: string | null
}

async function createNewAccount({ input, email, verificationId, fallbackLocale, isApproved, invitationId }: NewAccountRequest): Promise<string> {
  const passwordHash = await hashPassword(input.password)
  const accountId = crypto.randomUUID()
  try {
    await getDatabase().begin(async (transaction) => {
      const verification = await findVerifiedVerification(transaction, verificationId, email)
      if (!verification) throw new ConflictError('errors.verificationUsed')
      await markConsumed(transaction, verification.id)
      const locale = input.locale ?? (isLocaleCode(verification.locale) ? verification.locale : fallbackLocale)
      await insertAccount(transaction, accountId, createPublicId(), {
        username: input.username, email, emailVerified: verification.proven, passwordHash, role: 'user',
        status: isApproved ? 'active' : 'pending', mustChangePassword: false,
        createdBy: null, givenNames: input.givenNames, familyNames: input.familyNames ?? null, locale,
      })
      // An invitation is used once: the account and its use stand or fall together
      if (invitationId && !(await markAccepted(transaction, invitationId, accountId))) throw new ConflictError('errors.invitationUsed')
    })
  }
  catch (error) {
    if (isUniqueViolation(error)) throw new ConflictError('errors.inUse')
    throw error
  }
  return accountId
}

/**
 * Last step: the account is created "pending" until the admin approves it (the admin is told by e-mail, with what the
 * person typed and where the request came from), or active at once when approvals are off. The given name, username
 * and password are always required; the rest as the admin configured (family names, photo and phone by default).
 * 16.13.1: the admission checks live in registration-admission.ts; this function only coordinates the phases.
 */
export async function completeRegistration(input: RegistrationComplete, avatar: AvatarUpload | null, fallbackLocale: LocaleCode, origin: RequestOrigin): Promise<UserStatus> {
  const { email, verificationId, invitationId } = await readTicketClaims(input.registrationToken)
  await assertUsableAvatar(avatar)
  await assertAdmissible(input, email, invitationId ?? null)
  const requireApproval = !invitationId && (await getSiteSettings()).registrationMode !== 'open'
  const accountId = await createNewAccount({ input, email, verificationId, fallbackLocale, isApproved: !requireApproval, invitationId: invitationId ?? null })
  const account = await completeNewProfile(accountId, input, avatar)
  const actor: AuditActor = { actorId: accountId, impersonatorId: null, ip: origin.ip }
  await recordAudit(actor, 'register', { type: 'user', id: accountId }, { username: input.username, approved: !requireApproval, invited: !!invitationId })
  if (invitationId) await recordAudit(actor, 'invitation_accepted', { type: 'user', id: accountId }, { invitation: invitationId })
  if (!requireApproval) return 'active'
  queueMail(buildRequestReceivedMail(buildAddressRecipient(email, input.givenNames, selectMailLocale(account), accountId), input.username))
  await notifyAdminOfRequest(await findAccountById(getDatabase(), accountId) ?? account, origin)
  return 'pending'
}

/** The new account's profile and photo (the default one without a photo). */
async function completeNewProfile(accountId: string, input: RegistrationComplete, avatar: AvatarUpload | null): Promise<Account> {
  const account = await findAccountById(getDatabase(), accountId)
  if (!account) throw new ConflictError('errors.inUse')
  await updateAccountProfile(account, input)
  if (avatar) await replaceAvatar(account, avatar)
  else await assignDefaultAvatarSafely(account)
  return account
}
