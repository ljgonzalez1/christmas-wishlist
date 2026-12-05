import type { AdminMailOverview, AdminMailResult } from '#shared/contracts/member-mails'
import { ADMIN_MAIL_BLOCK_HOURS, ADMIN_MAIL_LIMIT, ADMIN_MAIL_WINDOW_BLOCKS, computeWindowStart, describeMailAllowance } from '#shared/domain/member-mail-limits'
import type { AdminMailInput } from '#shared/validation/member-mails'
import { getDatabase } from '#server/core/database/connection'
import { getDisplayName } from '../accounts/account-names'
import { findAccountById, listMembersForAdmin } from '../accounts/account-repository'
import type { AuditActor } from '../audit/audit-actions'
import { recordAudit } from '../audit/audit-service'
import { buildAccountRecipient } from '../mail/mail-recipients'
import { sendMailWithOutcome } from '../mail/mail-sender'
import { buildAdminMessageMail } from '../mail/messages/member-mails'
import { insertMemberMail, listAdminMailTimes, lockMemberMails, markMemberMailFailed } from './member-mail-repository'

/**
 * The admin's own e-mails to members (16.9.0): to one or several at once, each counted on their own — at most 5 in a
 * moving window of 2 days counted in blocks of 6 hours. A member who reached it is skipped (and told when one more
 * may go) while the others get it; one that could not leave does not count.
 */
function formatIsoTime(time: number | null): string | null {
  return time === null ? null : new Date(time).toISOString()
}

export async function getAdminMailOverview(): Promise<AdminMailOverview> {
  const now = Date.now()
  const members = await listMembersForAdmin(getDatabase(), 'all', null)
  const times = await listAdminMailTimes(getDatabase(), members.map(member => member.id), new Date(computeWindowStart(now)))
  const recipients = members.map((member) => {
    const allowance = describeMailAllowance(times.get(member.id) ?? [], now)
    return {
      id: member.id, username: member.username, name: getDisplayName(member), status: member.status, hasEmail: !!member.email,
      used: allowance.used, left: allowance.left, nextFreeAt: formatIsoTime(allowance.nextFreeAt),
    }
  })
  return { recipients, limit: ADMIN_MAIL_LIMIT, windowHours: ADMIN_MAIL_BLOCK_HOURS * ADMIN_MAIL_WINDOW_BLOCKS, blockHours: ADMIN_MAIL_BLOCK_HOURS }
}

/** Takes one of the member's places (or says when one frees up); null when they have none left. */
async function claimPlace(userId: string, adminId: string, subject: string): Promise<{ id: number } | { nextFreeAt: number | null }> {
  return await getDatabase().begin(async (transaction) => {
    await lockMemberMails(transaction, userId)
    const now = Date.now()
    const times = (await listAdminMailTimes(transaction, [userId], new Date(computeWindowStart(now)))).get(userId) ?? []
    const allowance = describeMailAllowance(times, now)
    if (allowance.left === 0) return { nextFreeAt: allowance.nextFreeAt }
    return { id: await insertMemberMail(transaction, { userId, kind: 'admin', sentBy: adminId, subject }) }
  })
}

async function sendToOne(userId: string, adminId: string, input: AdminMailInput): Promise<AdminMailResult> {
  const account = await findAccountById(getDatabase(), userId)
  if (!account || account.role !== 'user') return { userId, outcome: 'notFound', nextFreeAt: null }
  if (!account.email) return { userId, outcome: 'noEmail', nextFreeAt: null }
  const place = await claimPlace(userId, adminId, input.subject)
  if (!('id' in place)) return { userId, outcome: 'limit', nextFreeAt: formatIsoTime(place.nextFreeAt) }
  const delivery = await sendMailWithOutcome(buildAdminMessageMail(buildAccountRecipient(account), input.subject, input.body))
  if (delivery.status === 'sent' || delivery.status === 'logged') return { userId, outcome: 'sent', nextFreeAt: null }
  await markMemberMailFailed(getDatabase(), place.id)
  return { userId, outcome: 'failed', nextFreeAt: null }
}

export async function sendAdminMail(adminId: string, input: AdminMailInput, actor: AuditActor): Promise<AdminMailResult[]> {
  const results: AdminMailResult[] = []
  for (const userId of [...new Set(input.userIds)]) results.push(await sendToOne(userId, adminId, input))
  const count = (outcome: AdminMailResult['outcome']): number => results.filter(result => result.outcome === outcome).length
  await recordAudit(actor, 'admin_mail_sent', { type: 'settings', id: 'member_mails' }, {
    sent: count('sent'), limit: count('limit'), noEmail: count('noEmail'), failed: count('failed'), subject: input.subject.slice(0, 120),
  })
  return results
}
