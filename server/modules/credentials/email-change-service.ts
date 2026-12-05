import { TUNING } from '#shared/config/tuning'
import { CHANGE_CONFIRMATION_TTL_MINUTES } from '#shared/constants/limits'
import { createDeferredMessage } from '#shared/i18n/deferred-messages'
import { getDatabase, type Transaction } from '#server/core/database/connection'
import { BadRequestError, ConflictError, ValidationError } from '#server/core/errors/app-errors'
import { isUniqueViolation } from '#server/core/errors/database-errors'
import { claimCooldown } from '#server/core/security/cooldown'
import { createRandomToken, hashToken } from '#server/core/security/tokens'
import { findAccountById, isEmailTaken } from '../accounts/account-repository'
import type { Account } from '../accounts/account-types'
import { updateEmail } from '../accounts/credential-repository'
import type { AuditActor } from '../audit/audit-actions'
import { recordAudit } from '../audit/audit-service'
import { signOutEverywhere } from '../auth/session-service'
import { buildAccountRecipient, buildAddressRecipient, selectMailLocale } from '../mail/mail-recipients'
import { queueMail } from '../mail/mail-sender'
import {
  buildEmailChangedByAdminMail, buildEmailChangedMail, buildEmailChangeToNewAddressMail, buildEmailChangeToOldAddressMail,
} from '../mail/messages/credential-mails'
import {
  confirmEmailSide, findEmailChangeByToken, insertPendingEmailChange, invalidatePendingEmailChanges, type PendingEmailChange,
} from './email-change-repository'
import { assertCurrentPassword } from './password-change-service'
import type { EmailChangeProgress } from '#shared/contracts/account'

const CHANGE_COOLDOWN_SECONDS = TUNING.serverModulesCredentialsEmailChangeService.CHANGE_COOLDOWN_SECONDS

function rejectTakenEmail(field: string): never {
  throw new ValidationError({ [field]: createDeferredMessage('errors.emailTaken') })
}

/** Writes the address and signs the account out everywhere (every e-mail change does). */
async function applyEmail(transaction: Transaction, accountId: string, email: string | null, isVerified: boolean): Promise<void> {
  await updateEmail(transaction, accountId, email, isVerified)
  await signOutEverywhere(transaction, accountId)
}

async function runEmailWrite(field: string, write: (transaction: Transaction) => Promise<void>): Promise<void> {
  try {
    await getDatabase().begin(write)
  }
  catch (error) {
    if (isUniqueViolation(error)) rejectTakenEmail(field)
    throw error
  }
}

/**
 * A member with an e-mail asks to change it: password first, then a link to BOTH addresses. A taken address gets
 * the same answer (it is not revealed); the change applies only when both links were opened.
 */
export async function requestEmailChange(account: Account, newEmail: string, password: string, actor: AuditActor): Promise<void> {
  await assertCurrentPassword(account, password, 'password')
  if (newEmail === account.email) throw new ValidationError({ newEmail: createDeferredMessage('errors.emailEqual') })
  await claimCooldown([`email-change:${account.id}`, `email-change:to:${newEmail}`], CHANGE_COOLDOWN_SECONDS)
  if (await isEmailTaken(getDatabase(), newEmail)) return
  const newToken = createRandomToken()
  const oldToken = createRandomToken()
  await getDatabase().begin(async (transaction) => {
    await invalidatePendingEmailChanges(transaction, account.id)
    await insertPendingEmailChange(transaction, account.id, newEmail, hashToken(newToken), hashToken(oldToken), CHANGE_CONFIRMATION_TTL_MINUTES)
  })
  const newAddress = buildAddressRecipient(newEmail, account.name, selectMailLocale(account), account.id)
  queueMail(buildEmailChangeToNewAddressMail(newAddress, account.username, newToken))
  queueMail(buildEmailChangeToOldAddressMail(buildAccountRecipient(account), account.username, newEmail, oldToken))
  await recordAudit(actor, 'email_change_requested', { type: 'user', id: account.id })
}

async function completeEmailChange(transaction: Transaction, change: PendingEmailChange): Promise<void> {
  if (await isEmailTaken(transaction, change.newEmail, change.userId)) throw new ConflictError('errors.emailTaken')
  await invalidatePendingEmailChanges(transaction, change.userId)
  await applyEmail(transaction, change.userId, change.newEmail, true)
}

function tellBothAddresses(account: Account, newEmail: string): void {
  const locale = selectMailLocale(account)
  if (account.email) queueMail(buildEmailChangedMail(buildAccountRecipient(account), account.username, newEmail, 'old'))
  queueMail(buildEmailChangedMail(buildAddressRecipient(newEmail, account.name, locale, account.id), account.username, newEmail, 'new'))
}

/** One of the two links (no session needed). The second one applies the change. */
export async function confirmEmailChange(token: string, ip: string | null): Promise<void> {
  const before = await findEmailChangeByToken(getDatabase(), hashToken(token))
  const account = before ? await findAccountById(getDatabase(), before.userId) : null
  if (!before || !account || before.usedAt) throw new BadRequestError(before?.usedAt ? 'errors.linkUsed' : 'errors.linkInvalid')
  const isCompleted = await getDatabase().begin(async (transaction) => {
    const change = await findEmailChangeByToken(transaction, hashToken(token))
    if (!change || change.usedAt) throw new BadRequestError('errors.linkUsed')
    await confirmEmailSide(transaction, change.id, change.side)
    const isBothConfirmed = (change.side === 'new' || change.newConfirmedAt !== null) && (change.side === 'old' || change.oldConfirmedAt !== null)
    if (isBothConfirmed) await completeEmailChange(transaction, change)
    return isBothConfirmed
  })
  if (!isCompleted) return
  await recordAudit({ actorId: account.id, impersonatorId: null, ip }, 'email_changed', { type: 'user', id: account.id }, { from: account.email, to: before.newEmail })
  tellBothAddresses(account, before.newEmail)
}

/** Whether the change of this link is still waiting for the other address. */
export async function getEmailChangeProgress(token: string): Promise<EmailChangeProgress> {
  const change = await findEmailChangeByToken(getDatabase(), hashToken(token))
  return change?.usedAt ? 'done' : 'waiting'
}

/** Members without e-mail (created by the admin) add one with just their password: it applies at once. */
export async function addEmail(account: Account, email: string, password: string, actor: AuditActor): Promise<void> {
  await assertCurrentPassword(account, password, 'password')
  if (account.email) throw new ConflictError('errors.invalidState')
  if (await isEmailTaken(getDatabase(), email)) rejectTakenEmail('email')
  await runEmailWrite('email', transaction => applyEmail(transaction, account.id, email, false))
  queueMail(buildEmailChangedMail(buildAddressRecipient(email, account.name, selectMailLocale(account), account.id), account.username, email, 'new'))
  await recordAudit(actor, 'email_set', { type: 'user', id: account.id })
}

/** The admin changes its own e-mail (or removes it) with its password; no confirmation e-mails. */
export async function changeAdminEmail(admin: Account, newEmail: string | null, password: string, actor: AuditActor): Promise<void> {
  await assertCurrentPassword(admin, password)
  if (newEmail === admin.email) throw new ValidationError({ newEmail: createDeferredMessage('errors.emailEqual') })
  if (newEmail && await isEmailTaken(getDatabase(), newEmail, admin.id)) rejectTakenEmail('newEmail')
  await runEmailWrite('newEmail', transaction => applyEmail(transaction, admin.id, newEmail, newEmail !== null))
  await recordAudit(actor, 'admin_email_changed', { type: 'user', id: admin.id }, { from: admin.email, to: newEmail })
}

/** The admin edits a member's e-mail: it applies at once, both addresses are told and the member is signed out. */
export async function setMemberEmail(member: Account, newEmail: string | null): Promise<void> {
  if (newEmail && await isEmailTaken(getDatabase(), newEmail, member.id)) rejectTakenEmail('email')
  await runEmailWrite('email', transaction => applyEmail(transaction, member.id, newEmail, false))
  const locale = selectMailLocale(member)
  if (member.email) queueMail(buildEmailChangedByAdminMail(buildAccountRecipient(member), member.username, newEmail))
  if (newEmail) queueMail(buildEmailChangedByAdminMail(buildAddressRecipient(newEmail, member.name, locale, member.id), member.username, newEmail))
}
