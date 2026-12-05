export const USER_ROLES = ['user', 'admin'] as const
export type UserRole = typeof USER_ROLES[number]

export const USER_STATUSES = ['pending', 'active', 'blocked'] as const
export type UserStatus = typeof USER_STATUSES[number]

/**
 * item = a thing (one or more units) someone gives whole (or split); money = an amount every giver gives their own
 * part of; giftcard = a card for an amount in a range, claimed once
 */
export const GIFT_KINDS = ['item', 'money', 'giftcard'] as const
export type GiftKind = typeof GIFT_KINDS[number]

export const RESERVATION_STATUSES = ['reserved', 'purchased', 'wrapped', 'delivered'] as const
export type ReservationStatus = typeof RESERVATION_STATUSES[number]

export const EXTRA_GIFT_STATUSES = ['idea', 'purchased', 'wrapped', 'delivered'] as const
export type ExtraGiftStatus = typeof EXTRA_GIFT_STATUSES[number]

export const SPLIT_STATUSES = ['pending', 'accepted', 'rejected', 'cancelled', 'expired', 'suspended'] as const
export type SplitStatus = typeof SPLIT_STATUSES[number]
