import { getDatabase } from '#server/core/database/connection'
import { NotFoundError } from '#server/core/errors/app-errors'
import type { AuditActor } from '../audit/audit-actions'
import { recordAudit } from '../audit/audit-service'

/**
 * Recommended fields (16.9.0): the owner was told once which recommended fields a gift lacks and kept it that way.
 * The mark is kept on the gift (the reminder never comes again for it) and the decision goes to the activity log.
 */
export async function markRecommendationsSeen(ownerId: string, giftId: string, fields: readonly string[], actor: AuditActor): Promise<void> {
  const database = getDatabase()
  const [owned] = await database<{ seen: boolean }[]>`
    SELECT recommendations_seen_at IS NOT NULL AS seen FROM gifts WHERE id = ${giftId} AND owner_id = ${ownerId} AND withdrawn_at IS NULL`
  if (!owned) throw new NotFoundError('errors.giftNotFound')
  if (owned.seen) return
  await database`UPDATE gifts SET recommendations_seen_at = now() WHERE id = ${giftId} AND recommendations_seen_at IS NULL`
  await recordAudit(actor, 'gift_recommendations_skipped', { type: 'gift', id: giftId }, { fields: fields.join(',').slice(0, 200) })
}
