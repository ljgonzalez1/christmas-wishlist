import type { AppNotification } from '#shared/contracts/notification'
import { isReadOnlyConnection, useConnectionState } from './connectivity'
import { useNotificationService } from './services'
import { useSession } from './session'

/**
 * The member's in-app notifications, shared by the bell (shown only while some are new) and the account menu
 * ("Notifications", always there): one list, one unread count, one open panel (16.4).
 */
export function useNotificationFeed() {
  const notifications = useState<AppNotification[]>('ln-notifications', () => [])
  const unreadCount = useState<number>('ln-notifications-unread', () => 0)
  const isPanelOpen = useState<boolean>('ln-notifications-open', () => false)
  const { isMember } = useSession()
  const notificationService = useNotificationService()
  const connection = useConnectionState()

  /** Offline it waits (the connection monitor refreshes everything when it is back). @returns whether more are new */
  async function refreshNotifications(): Promise<boolean> {
    if (!isMember.value || isReadOnlyConnection(connection.value)) return false
    try {
      const feed = await notificationService.fetchNotifications()
      const hasMore = feed.unread > unreadCount.value
      notifications.value = feed.items
      unreadCount.value = feed.unread
      return hasMore
    }
    catch {
      // Offline: the next refresh catches up
      return false
    }
  }

  /** The count clears once the server confirmed it (nothing is shown as done before it is). */
  async function markAllRead(): Promise<void> {
    if (!unreadCount.value) return
    const isSaved = await notificationService.markNotificationsRead().then(() => true, () => false)
    if (isSaved) unreadCount.value = 0
  }

  return { notifications, unreadCount, isPanelOpen, refreshNotifications, markAllRead }
}
