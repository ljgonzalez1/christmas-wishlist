import type { AccountAction } from '#shared/validation/admin-accounts'
import { getDatabase } from '#server/core/database/connection'
import { ConflictError } from '#server/core/errors/app-errors'
import type { Account } from '../accounts/account-types'
import { requirePasswordChange } from '../accounts/credential-repository'
import type { AuditActor } from '../audit/audit-actions'
import { recordAudit } from '../audit/audit-service'
import { signOutEverywhere } from '../auth/session-service'
import { issuePasswordReset } from '../credentials/password-reset-service'
import { approveMember, blockMember, rejectMember, unblockMember } from './membership-lifecycle-service'

function assertActive(member: Account): void {
  if (member.status !== 'active') throw new ConflictError('errors.invalidState')
}

async function sendPasswordReset(member: Account): Promise<void> {
  assertActive(member)
  if (!member.email) throw new ConflictError('errors.noEmailForReset')
  await issuePasswordReset(member, true)
}

/** The member must choose a new password at the next sign-in (by e-mail link when the account has an address). */
async function forcePasswordChange(member: Account): Promise<void> {
  assertActive(member)
  await getDatabase().begin(async (transaction) => {
    await requirePasswordChange(transaction, member.id)
    await signOutEverywhere(transaction, member.id)
  })
  if (member.email) await issuePasswordReset(member, true)
}

async function revokeMemberSessions(member: Account): Promise<void> {
  await getDatabase().begin(transaction => signOutEverywhere(transaction, member.id))
}

const ACTION_HANDLERS: Record<AccountAction, (member: Account, reason: string | null) => Promise<void>> = {
  approve: member => approveMember(member),
  reject: (member, reason) => rejectMember(member, reason),
  block: (member, reason) => blockMember(member, reason),
  unblock: member => unblockMember(member),
  send_password_reset: member => sendPasswordReset(member),
  require_password_change: member => forcePasswordChange(member),
  revoke_sessions: member => revokeMemberSessions(member),
}

/**
 * An admin action on a member account. When it comes from the e-mailed review link there is no admin session:
 * the audit then records the admin as actor "via e-mail".
 */
export async function applyMemberAction(member: Account, action: AccountAction, reason: string | null, actor: AuditActor, isFromEmail = false): Promise<void> {
  await ACTION_HANDLERS[action](member, reason)
  await recordAudit(actor, 'admin_user_action', { type: 'user', id: member.id }, {
    action, username: member.username, reason, via: isFromEmail ? 'email' : 'panel',
  })
}
