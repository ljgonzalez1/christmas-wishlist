import type { NotificationKind } from '../contracts/notification'
import type { MessageKey } from '../i18n/message-types'
import type { Translator } from '../i18n/translate'

/** The sentence of each in-app notice: the bell and the web push say the same thing. */
export const NOTIFICATION_TEXT_KEYS: Record<NotificationKind, MessageKey> = {
  split_invite: 'notif.splitInvite', reservation_released: 'notif.released', gift_changed: 'notif.giftChanged',
  gift_withdrawn: 'notif.giftWithdrawn', options_reminder: 'notif.optionsReminder',
}

export interface NotificationTextSource {
  kind: NotificationKind
  giftName: string | null
  reason: string | null
}

export function describeNotificationText(notification: NotificationTextSource, translate: Translator): string {
  const gift = notification.giftName ?? translate('notif.giftUnnamed')
  return translate(NOTIFICATION_TEXT_KEYS[notification.kind], { gift, days: Number(notification.reason ?? 0) })
}

/**
 * Where a push notice opens: generic paths that send each member to their own page (/me → /me/<them>, …). The
 * bell knows the member's own paths and uses them directly.
 */
export function findNotificationPushPath(kind: NotificationKind): string {
  if (kind === 'split_invite') return '/'
  if (kind === 'options_reminder') return '/me'
  return '/reservations'
}
