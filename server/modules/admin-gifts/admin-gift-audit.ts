import { logger } from '#server/core/logging/logger'
import type { AuditActor } from '../audit/audit-actions'
import { recordAudit } from '../audit/audit-service'

/**
 * The admin's edits of a member's gift (16.6) stay in the audit log and the app log, as the admin's. The member is
 * never told; whoever gives it gets the usual "the gift changed" notice, never saying who changed it.
 */
export async function recordAdminGiftEdit(actor: AuditActor, giftId: string, ownerId: string, fields: readonly string[]): Promise<void> {
  logger.info('gift edited by the admin', { giftId, ownerId, fields: fields.join(',') })
  await recordAudit(actor, 'gift_admin_updated', { type: 'gift', id: giftId }, { owner: ownerId, fields: fields.join(', ').slice(0, 300) })
}
