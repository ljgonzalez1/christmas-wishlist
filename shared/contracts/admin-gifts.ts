import type { ExtraGiftStatus, GiftKind, ReservationStatus } from '../constants/statuses'
import type { Gift } from './gift'

/** Somebody who gives (part of) a gift: who and how far along. Shown to the admin only after tapping the eye. */
export interface AdminGiftGiver {
  name: string
  publicId: string | null
  /** Units taken (items); 1 for a gift card or money */
  quantity: number
  /** A gift card's chosen amount or a pledge of money; null for items */
  amount: number | null
  /** null for money (pledges have no tracking) */
  status: ReservationStatus | null
}

/** One gift of anybody, as the admin's list shows it (16.6): a wish-list gift or an extra gift a member gives. */
export interface AdminGiftRow {
  id: string
  /** "wish": on somebody's list; "extra": a member's private extra gift for someone */
  source: 'wish' | 'extra'
  kind: GiftKind
  name: string
  photoUrl: string | null
  /** Price of an item, or the amount of an extra gift */
  price: number | null
  amountMin: number | null
  amountMax: number | null
  quantity: number
  priority: number | null
  secondhandOk: boolean
  groupName: string | null
  /** 16.14.1: its group of options or combined gift (the list counts a group once); null alone or for extra gifts */
  groupId?: string | null
  /** Who asked for it (wish) or who gives it (extra) */
  ownerName: string
  ownerPublicId: string
  ownerStatus: string
  /** Extra gifts: who it is for (a member's name or anybody's) */
  recipientName: string | null
  received: boolean
  withdrawn: boolean
  /** Extra gifts: idea → delivered */
  extraStatus: ExtraGiftStatus | null
  givers: AdminGiftGiver[]
  createdAt: string
  updatedAt: string
}

/** A wish-list gift as someone else sees it, for the admin's preview (16.6). */
export type AdminGiftPerspective = 'giver' | 'owner'

export interface AdminGiftView {
  perspective: AdminGiftPerspective
  gift: Gift
}
