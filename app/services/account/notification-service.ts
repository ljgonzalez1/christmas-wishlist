import type { ActionResult } from '#shared/contracts/common'
import type { NotificationFeed } from '#shared/contracts/notification'
import type { ApiClient } from '../api/api-client'

/** The bell: in-app notices (released reservations, split invitations, system alerts for the admin). */
export interface NotificationService {
  fetchNotifications(): Promise<NotificationFeed>
  /** Without ids every notice is marked as read */
  markNotificationsRead(ids?: string[]): Promise<ActionResult>
}

export function createNotificationService(api: ApiClient): NotificationService {
  return {
    fetchNotifications: () => api.get<NotificationFeed>('/me/notifications'),
    markNotificationsRead: ids => api.post<ActionResult>('/me/notifications/read', ids ? { ids } : {}),
  }
}
