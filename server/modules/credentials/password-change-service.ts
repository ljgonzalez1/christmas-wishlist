import { TUNING } from '#shared/config/tuning'
import { CHANGE_CONFIRMATION_TTL_MINUTES } from '#shared/constants/limits'
import { createDeferredMessage } from '#shared/i18n/deferred-messages'
import { getDatabase } from '#server/core/database/connection'
import { BadRequestError, ValidationError } from '#server/core/errors/app-errors'
import { claimCooldown } from '#server/core/security/cooldown'
import { hashPassword, isPasswordCorrect } from '#server/core/security/password-hashing'
import { createRandomToken, hashToken } from '#server/core/security/tokens'
import { findAccountById } from '../accounts/account-repository'
import type { Account } from '../accounts/account-types'
import { findPasswordHash, updatePassword } from '../accounts/credential-repository'
import type { AuditActor } from '../audit/audit-actions'
import { recordAudit } from '../audit/audit-service'
import { signOutEverywhere } from '../auth/session-service'
import { buildAccountRecipient } from '../mail/mail-recipients'
import { queueMail, sendMailOrFail } from '../mail/mail-sender'
import { buildPasswordChangeConfirmationMail, buildPasswordChangedMail } from '../mail/messages/credential-mails'
import { assertAdminPasswordUsable, assertPasswordAccepted, listAdminPasswordWarnings } from '../passwords/password-validator'
import { findUsablePendingChange, insertPendingChange, invalidatePendingChanges, markPendingChangeUsed } from './credential-tokens-repository'
import { assertPasswordsMatch, describePasswordOwner } from './password-input'

const CHANGE_COOLDOWN_SECONDS = TUNING.serverModulesCredentialsPasswordChangeService.CHANGE_COOLDOWN_SECONDS

export interface PasswordChangeInput {
  currentPassword: string
  password: string
  passwordConfirm: string
}

/** @throws ValidationError on the given field when the password is wrong. */
export async function assertCurrentPassword(account: Account, password: string, field = 'currentPassword'): Promise<void> {
  if (!(await isPasswordCorrect(password, await findPasswordHash(getDatabase(), account.id)))) {
    throw new ValidationError({ [field]: createDeferredMessage('errors.wrongPassword') })
  }
}

async function validateChange(account: Account, input: PasswordChangeInput): Promise<void> {
  await assertCurrentPassword(account, input.currentPassword)
  assertPasswordsMatch(input.password, input.passwordConfirm)
  if (input.password === input.currentPassword) throw new ValidationError({ password: createDeferredMessage('api.passwordSame') })
}

/** Members without e-mail (created by the admin) change it at once; every session is closed. */
export async function changePasswordDirectly(account: Account, input: PasswordChangeInput, actor: AuditActor): Promise<void> {
  await validateChange(account, input)
  await assertPasswordAccepted(input.password, describePasswordOwner(account))
  const passwordHash = await hashPassword(input.password)
  await getDatabase().begin(async (transaction) => {
    await updatePassword(transaction, account.id, { passwordHash, policyExempt: false, mustChangePassword: false })
    await signOutEverywhere(transaction, account.id)
  })
  await recordAudit(actor, 'password_changed', { type: 'user', id: account.id }, { direct: true })
}

/** Members with e-mail confirm the change from a link; nothing changes until then. */
export async function requestPasswordChange(account: Account, input: PasswordChangeInput, actor: AuditActor): Promise<void> {
  await validateChange(account, input)
  await assertPasswordAccepted(input.password, describePasswordOwner(account))
  await claimCooldown([`password-change:${account.id}`], CHANGE_COOLDOWN_SECONDS)
  const passwordHash = await hashPassword(input.password)
  const token = createRandomToken()
  await getDatabase().begin(async (transaction) => {
    await invalidatePendingChanges(transaction, account.id)
    await insertPendingChange(transaction, account.id, passwordHash, hashToken(token), CHANGE_CONFIRMATION_TTL_MINUTES)
  })
  await sendMailOrFail(buildPasswordChangeConfirmationMail(buildAccountRecipient(account), account.username, token))
  await recordAudit(actor, 'password_change_requested', { type: 'user', id: account.id })
}

/** The confirmation link (single use, no session needed): applies the change and signs out everywhere. */
export async function confirmPasswordChange(token: string, ip: string | null): Promise<void> {
  const userId = await getDatabase().begin(async (transaction) => {
    const pending = await findUsablePendingChange(transaction, hashToken(token))
    if (!pending) throw new BadRequestError('errors.linkInvalid')
    await markPendingChangeUsed(transaction, pending.id)
    await updatePassword(transaction, pending.userId, { passwordHash: pending.newHash, policyExempt: false, mustChangePassword: false })
    await signOutEverywhere(transaction, pending.userId)
    return pending.userId
  })
  await recordAudit({ actorId: userId, impersonatorId: null, ip }, 'password_changed', { type: 'user', id: userId })
  const account = await findAccountById(getDatabase(), userId)
  if (account) queueMail(buildPasswordChangedMail(buildAccountRecipient(account), account.username))
}

/**
 * The admin's own password: current + new + confirmation, never by e-mail. The admin is the only account allowed
 * to break the policy (any password of at least one character); what it breaks is reported as warnings.
 */
export async function changeAdminPassword(admin: Account, input: PasswordChangeInput, actor: AuditActor): Promise<void> {
  await validateChange(admin, input)
  assertAdminPasswordUsable(input.password)
  const isPolicyBroken = (await listAdminPasswordWarnings(input.password, describePasswordOwner(admin))).length > 0
  const passwordHash = await hashPassword(input.password)
  await getDatabase().begin(async (transaction) => {
    await updatePassword(transaction, admin.id, { passwordHash, policyExempt: isPolicyBroken, mustChangePassword: false })
    await signOutEverywhere(transaction, admin.id)
  })
  await recordAudit(actor, 'admin_password_changed', { type: 'user', id: admin.id }, { weak: isPolicyBroken })
}
