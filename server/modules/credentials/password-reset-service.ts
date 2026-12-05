import { TUNING } from '#shared/config/tuning'
import { PASSWORD_RESET_TTL_MINUTES } from '#shared/constants/limits'
import { getDatabase } from '#server/core/database/connection'
import { BadRequestError } from '#server/core/errors/app-errors'
import { claimCooldown } from '#server/core/security/cooldown'
import { hashPassword } from '#server/core/security/password-hashing'
import { createRandomToken, hashToken } from '#server/core/security/tokens'
import { findAccountById, findAccountByLogin } from '../accounts/account-repository'
import type { Account } from '../accounts/account-types'
import { updatePassword } from '../accounts/credential-repository'
import type { AuditActor } from '../audit/audit-actions'
import { recordAudit } from '../audit/audit-service'
import { signOutEverywhere } from '../auth/session-service'
import { buildAccountRecipient } from '../mail/mail-recipients'
import { queueMail } from '../mail/mail-sender'
import { buildAdminPasswordResetMail, buildPasswordChangedMail, buildPasswordResetMail } from '../mail/messages/credential-mails'
import { assertPasswordAccepted } from '../passwords/password-validator'
import { findUsableReset, insertPasswordReset, invalidateOpenResets, invalidatePendingChanges, markResetUsed } from './credential-tokens-repository'
import { assertPasswordsMatch, describePasswordOwner } from './password-input'

const RESET_COOLDOWN_SECONDS = TUNING.serverModulesCredentialsPasswordResetService.RESET_COOLDOWN_SECONDS

/** E-mails a new reset link (older ones stop working). Accounts without e-mail cannot reset this way. */
export async function issuePasswordReset(account: Account, isRequestedByAdmin: boolean): Promise<void> {
  if (!account.email) return
  const token = createRandomToken()
  await getDatabase().begin(async (transaction) => {
    await invalidateOpenResets(transaction, account.id)
    await insertPasswordReset(transaction, account.id, hashToken(token), PASSWORD_RESET_TTL_MINUTES)
  })
  const recipient = buildAccountRecipient(account)
  queueMail(isRequestedByAdmin
    ? buildAdminPasswordResetMail(recipient, account.username, token)
    : buildPasswordResetMail(recipient, account.username, token))
}

/**
 * "Forgot my password": always the same answer, so it never tells whether the account exists. The admin does not
 * depend on e-mail (it changes its password from its profile or with ADMIN_RESET_FROM_ENV).
 */
export async function requestPasswordReset(login: string, instanceId: string | null, ip: string | null): Promise<void> {
  const account = await findAccountByLogin(getDatabase(), login)
  if (!account || account.status !== 'active' || account.role === 'admin') return
  const keys = [`reset:user:${account.id}`, ...(instanceId ? [`reset:instance:${instanceId}`] : [])]
  try {
    await claimCooldown(keys, RESET_COOLDOWN_SECONDS)
  }
  catch {
    return
  }
  await issuePasswordReset(account, false)
  await recordAudit({ actorId: null, impersonatorId: null, ip }, 'password_reset_requested', { type: 'user', id: account.id })
}

/** The forced change of a member with e-mail goes through a reset link, which they can ask for again. */
export async function resendForcedReset(account: Account): Promise<void> {
  await claimCooldown([`reset:user:${account.id}`], RESET_COOLDOWN_SECONDS)
  await issuePasswordReset(account, true)
}

export interface PasswordResetInput {
  token: string
  password: string
  passwordConfirm: string
}

/** Sets the new password with the e-mailed link (single use) and signs the member out everywhere. */
export async function resetPassword(input: PasswordResetInput, ip: string | null): Promise<void> {
  assertPasswordsMatch(input.password, input.passwordConfirm)
  const tokenHash = hashToken(input.token)
  const preview = await findUsableReset(getDatabase(), tokenHash)
  const account = preview ? await findAccountById(getDatabase(), preview.userId) : null
  if (!account) throw new BadRequestError('errors.linkInvalid')
  await assertPasswordAccepted(input.password, describePasswordOwner(account))
  const passwordHash = await hashPassword(input.password)
  await getDatabase().begin(async (transaction) => {
    const reset = await findUsableReset(transaction, tokenHash)
    if (!reset) throw new BadRequestError('errors.linkUsed')
    await markResetUsed(transaction, reset.id)
    await updatePassword(transaction, account.id, { passwordHash, policyExempt: false, mustChangePassword: false })
    await invalidatePendingChanges(transaction, account.id)
    await signOutEverywhere(transaction, account.id)
  })
  const actor: AuditActor = { actorId: account.id, impersonatorId: null, ip }
  await recordAudit(actor, 'password_reset', { type: 'user', id: account.id })
  queueMail(buildPasswordChangedMail(buildAccountRecipient(account), account.username))
}
