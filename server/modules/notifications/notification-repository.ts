import { TUNING } from '#shared/config/tuning'
import type { NotificationKind } from '#shared/contracts/notification'
import type { QueryRunner } from '#server/core/database/connection'

export interface NotificationRecord {
  id: string
  kind: NotificationKind
  giftName: string | null
  reason: string | null
  readAt: Date | null
  createdAt: Date
}

const FEED_SIZE = TUNING.serverModulesNotificationsNotificationRepository.FEED_SIZE

export async function insertInvitationNotification(runner: QueryRunner, userId: string, invitationId: string, giftName: string): Promise<void> {
  await runner`
    INSERT INTO notifications (id, user_id, kind, gift_name, invitation_id)
    VALUES (${crypto.randomUUID()}, ${userId}, 'split_invite', ${giftName}, ${invitationId})`
}

export async function listRecentNotifications(runner: QueryRunner, userId: string): Promise<NotificationRecord[]> {
  return await runner<NotificationRecord[]>`
    SELECT id, kind, gift_name, reason, read_at, created_at FROM notifications
     WHERE user_id = ${userId} ORDER BY created_at DESC LIMIT ${FEED_SIZE}`
}

export async function markNotificationsRead(runner: QueryRunner, userId: string, notificationIds: string[] | null): Promise<void> {
  if (notificationIds) {
    await runner`UPDATE notifications SET read_at = now() WHERE user_id = ${userId} AND id = ANY(${notificationIds}::uuid[]) AND read_at IS NULL`
    return
  }
  await runner`UPDATE notifications SET read_at = now() WHERE user_id = ${userId} AND read_at IS NULL`
}

/** An answered invitation no longer needs attention. */
export async function markInvitationNotificationRead(runner: QueryRunner, invitationId: string): Promise<void> {
  await runner`UPDATE notifications SET read_at = now() WHERE invitation_id = ${invitationId} AND read_at IS NULL`
}

/**
 * Tells whoever claimed or shares a gift that its owner changed or removed it (the owner is never told who). One save
 * may touch the gift several times (its fields, then each photo): a change they were told about in the last minutes
 * and have not read yet is not told again.
 */
export async function insertGiftHolderNotices(runner: QueryRunner, giftId: string, kind: 'gift_changed' | 'gift_withdrawn'): Promise<void> {
  await runner`
    INSERT INTO notifications (user_id, kind, gift_name)
    SELECT holder.user_id, ${kind}, gift.name
      FROM gifts gift
      JOIN (SELECT reservation.reserver_id AS user_id FROM gift_reservations reservation WHERE reservation.gift_id = ${giftId}
            UNION
            SELECT share.invitee_user_id FROM split_invitations share
             WHERE share.gift_id = ${giftId} AND share.status = 'accepted' AND share.invitee_user_id IS NOT NULL
            UNION
            SELECT pledge.giver_id FROM money_pledges pledge WHERE pledge.gift_id = ${giftId}) holder ON true
     WHERE gift.id = ${giftId}
       AND (${kind}::text <> 'gift_changed' OR NOT EXISTS (
         SELECT 1 FROM notifications recent
          WHERE recent.user_id = holder.user_id AND recent.kind = 'gift_changed' AND recent.gift_name = gift.name
            AND recent.read_at IS NULL AND recent.created_at > now() - interval '10 minutes'))`
}
