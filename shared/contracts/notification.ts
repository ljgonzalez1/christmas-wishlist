/** Released reservation, split invitation, a claimed gift changed or withdrawn by its owner, add-options reminder. */
export const NOTIFICATION_KINDS = ['reservation_released', 'split_invite', 'gift_changed', 'gift_withdrawn', 'options_reminder'] as const
export type NotificationKind = typeof NOTIFICATION_KINDS[number]

/** In-app notice (the bell): for every member, also those without e-mail. */
export interface AppNotification {
  id: string
  kind: NotificationKind
  giftName: string | null
  reason: string | null
  read: boolean
  createdAt: string
}

export interface NotificationFeed {
  items: AppNotification[]
  unread: number
}
