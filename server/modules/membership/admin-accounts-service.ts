import { assertPhoneFree } from '../accounts/phone-uniqueness'
import { joinPersonNames } from '#shared/text/person-names'
import type { AdminAccountView } from '#shared/contracts/admin'
import { createDeferredMessage } from '#shared/i18n/deferred-messages'
import type { AccountCreate, AccountUpdate } from '#shared/validation/admin-accounts'
import { getDatabase } from '#server/core/database/connection'
import { ValidationError } from '#server/core/errors/app-errors'
import { isUniqueViolation } from '#server/core/errors/database-errors'
import { hashPassword } from '#server/core/security/password-hashing'
import { createPublicId } from '#server/core/security/tokens'
import { mapToAdminAccountView } from '../accounts/account-mapper'
import { assertUsernameNotReserved } from '../accounts/reserved-usernames'
import { findAccountById, insertAccount, isEmailTaken, isUsernameTaken, listMembersForAdmin, updateAdminNotes, type AccountStatusFilter } from '../accounts/account-repository'
import { assertRequiredAccountFields } from '../accounts/account-requirements'
import { assignDefaultAvatarSafely } from '../images/default-avatar'
import type { Account, Viewer } from '../accounts/account-types'
import { updateMustChangePassword, updatePassword } from '../accounts/credential-repository'
import type { AuditActor } from '../audit/audit-actions'
import { recordAudit } from '../audit/audit-service'
import { signOutEverywhere } from '../auth/session-service'
import { invalidatePendingChanges } from '../credentials/credential-tokens-repository'
import { describePasswordOwner } from '../credentials/password-input'
import { setMemberEmail } from '../credentials/email-change-service'
import { invalidatePendingEmailChanges } from '../credentials/email-change-repository'
import { countOwnedWishes } from '../gifts/gift-repository'
import { buildAddressRecipient, selectMailLocale } from '../mail/mail-recipients'
import { queueMail } from '../mail/mail-sender'
import { buildAccountCreatedMail } from '../mail/messages/account-mails'
import { assertPasswordAccepted } from '../passwords/password-validator'
import { updateAccountProfile } from '../profile/profile-service'
import { deleteMemberWithNotice, findMemberAccount } from './membership-lifecycle-service'

export async function listMemberAccounts(status: AccountStatusFilter, search: string | null, viewer: Viewer): Promise<AdminAccountView[]> {
  const members = await listMembersForAdmin(getDatabase(), status, search)
  return members.map(member => mapToAdminAccountView(member, viewer, member.giftCount))
}

export async function getMemberAccountView(memberId: string, viewer: Viewer): Promise<AdminAccountView> {
  const member = await findMemberAccount(memberId)
  return mapToAdminAccountView(member, viewer, await countOwnedWishes(getDatabase(), memberId))
}

function rejectField(field: 'username' | 'email' | 'password', messageKey: 'errors.usernameTaken' | 'errors.emailTaken' | 'errors.adminPasswordOnlyNoEmail'): never {
  throw new ValidationError({ [field]: createDeferredMessage(messageKey) })
}

async function assertNewAccountFree(input: AccountCreate): Promise<void> {
  assertUsernameNotReserved(input.username, 'username')
  if (await isUsernameTaken(getDatabase(), input.username)) rejectField('username', 'errors.usernameTaken')
  if (input.email && await isEmailTaken(getDatabase(), input.email)) rejectField('email', 'errors.emailTaken')
}

/**
 * The admin creates an active member account: names, a free username, a password and whatever fields the admin made
 * mandatory (a photo can be added afterwards, so it is not required here). The password
 * always follows the members' policy (only the admin's own may break it). A welcome e-mail never carries it.
 */
export async function createMemberAccount(accountId: string, input: AccountCreate, adminId: string, actor: AuditActor): Promise<void> {
  await assertNewAccountFree(input)
  await assertPhoneFree(input.phone ?? null, null)
  // The admin's form asks for names, username, e-mail and nickname; the member completes the rest later
  await assertRequiredAccountFields(input, ['phone', 'birthday', 'address', 'sizes', 'likes', 'initialBudget'])
  await assertPasswordAccepted(input.password, { username: input.username, email: input.email ?? null, name: joinPersonNames(input.givenNames, input.familyNames), nickname: input.nickname ?? null })
  const passwordHash = await hashPassword(input.password)
  try {
    await getDatabase().begin(transaction => insertAccount(transaction, accountId, createPublicId(), {
      username: input.username, email: input.email ?? null, emailVerified: false, passwordHash, role: 'user', status: 'active',
      mustChangePassword: input.mustChangePassword, createdBy: adminId, givenNames: input.givenNames, familyNames: input.familyNames ?? null, locale: input.locale ?? null,
    }))
  }
  catch (error) {
    if (isUniqueViolation(error)) rejectField('username', 'errors.usernameTaken')
    throw error
  }
  const account = await findAccountById(getDatabase(), accountId)
  if (account) await updateAccountProfile(account, input)
  if (account) await assignDefaultAvatarSafely(account)
  if (input.email && input.notifyByEmail) {
    queueMail(buildAccountCreatedMail(buildAddressRecipient(input.email, input.givenNames, selectMailLocale({ locale: input.locale ?? null }), accountId), input.username))
  }
  await recordAudit(actor, 'admin_user_created', { type: 'user', id: accountId }, { username: input.username, withEmail: Boolean(input.email) })
}

/** Whether saving these changes signs the member out everywhere (any e-mail or password change does). */
export function isSignOutCausedBy(member: Account, input: AccountUpdate): boolean {
  return (input.email !== undefined && input.email !== member.email) || Boolean(input.password)
}

/** The admin may set a member's password only while the account has no e-mail (otherwise: reset by e-mail). */
async function setMemberPassword(member: Account, password: string, finalEmail: string | null): Promise<void> {
  if (finalEmail) rejectField('password', 'errors.adminPasswordOnlyNoEmail')
  await assertPasswordAccepted(password, { ...describePasswordOwner(member), email: finalEmail })
  const passwordHash = await hashPassword(password)
  await getDatabase().begin(async (transaction) => {
    await updatePassword(transaction, member.id, { passwordHash, policyExempt: false, mustChangePassword: member.mustChangePassword })
    await invalidatePendingChanges(transaction, member.id)
    await signOutEverywhere(transaction, member.id)
  })
}

/** The admin edits any data of a member but the username. */
export async function updateMemberAccount(member: Account, input: AccountUpdate, actor: AuditActor): Promise<void> {
  const { email, password, mustChangePassword, adminNotes, ...profile } = input
  const isEmailChanged = email !== undefined && email !== member.email
  const finalEmail = email !== undefined ? email : member.email
  if (password) await setMemberPassword(member, password, finalEmail)
  await updateAccountProfile(member, profile)
  if (adminNotes !== undefined) await updateAdminNotes(getDatabase(), member.id, adminNotes ?? null)
  if (mustChangePassword !== undefined) await updateMustChangePassword(getDatabase(), member.id, mustChangePassword)
  if (isEmailChanged) {
    await invalidatePendingEmailChanges(getDatabase(), member.id)
    await setMemberEmail(member, email ?? null)
  }
  await recordAudit(actor, 'admin_user_updated', { type: 'user', id: member.id }, {
    username: member.username, emailChanged: isEmailChanged, passwordSet: Boolean(password),
  })
}

export async function deleteMemberAccount(member: Account, actor: AuditActor): Promise<void> {
  await deleteMemberWithNotice(member, true)
  await recordAudit(actor, 'admin_user_deleted', { type: 'user', id: member.id }, { username: member.username })
}
