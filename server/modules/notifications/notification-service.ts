import { TUNING } from '#shared/config/tuning'
import type { AppNotification, NotificationFeed } from '#shared/contracts/notification'
import { sanitizeText } from '#shared/text/sanitize-text'
import { getDatabase } from '#server/core/database/connection'
import { listRecentNotifications, markNotificationsRead, type NotificationRecord } from './notification-repository'

const REASON_MAX_LENGTH = TUNING.serverModulesNotificationsNotificationService.REASON_MAX_LENGTH

function mapToNotification(record: NotificationRecord): AppNotification {
  return {
    id: record.id,
    kind: record.kind,
    giftName: record.giftName ? sanitizeText(record.giftName) : null,
    reason: record.reason ? sanitizeText(record.reason).slice(0, REASON_MAX_LENGTH) : null,
    read: record.readAt !== null,
    createdAt: record.createdAt.toISOString(),
  }
}

export async function getNotificationFeed(userId: string): Promise<NotificationFeed> {
  const items = (await listRecentNotifications(getDatabase(), userId)).map(mapToNotification)
  return { items, unread: items.filter(item => !item.read).length }
}

/** Marks the given notifications (or all, when none are given) as read. */
export async function markRead(userId: string, notificationIds: string[] | null): Promise<void> {
  await markNotificationsRead(getDatabase(), userId, notificationIds)
}
