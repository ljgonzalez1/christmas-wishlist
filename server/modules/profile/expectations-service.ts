import { getDatabase } from '#server/core/database/connection'
import type { AuditActor } from '../audit/audit-actions'
import { recordAudit } from '../audit/audit-service'

/**
 * The notice after signing up (16.9.0): nothing on a list is promised — the site only orients whoever wants to give.
 * Every account created from 16.9.0 on sees it until the person accepts it (recorded in the activity log).
 */
export async function isExpectationsNoticePending(userId: string): Promise<boolean> {
  const [row] = await getDatabase()<{ pending: boolean }[]>`SELECT expectations_pending AS pending FROM users WHERE id = ${userId}`
  return row?.pending ?? false
}

export async function acceptExpectationsNotice(userId: string, actor: AuditActor): Promise<void> {
  const rows = await getDatabase()`UPDATE users SET expectations_pending = false WHERE id = ${userId} AND expectations_pending RETURNING id`
  if (rows.length) await recordAudit(actor, 'expectations_accepted', { type: 'user', id: userId })
}
