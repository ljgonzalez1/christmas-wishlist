import type { GiftKind, ReservationStatus } from '#shared/constants/statuses'
import type { GiftSortOrder } from '#shared/validation/gift'

/** A gift with its owner and (when there is one) its reservation, as stored. */
export interface GiftRecord {
  id: string
  kind: GiftKind
  amountMin: number | null
  amountMax: number | null
  /** The group this option belongs to (alternatives: the person asks for one of them, or the group's quantity) */
  groupId: string | null
  groupName: string | null
  /** 16.8.0: 'options' or 'set' (null on its own) */
  groupKind: 'options' | 'set' | null
  /** 16.8.0: an element's part in its set */
  partId: string | null
  partLabel: string | null
  partPosition: number | null
  partPickMin: number | null
  partPickMax: number | null
  /** 16.9.0: an element's alternative in its part: its units per set (shared among its elements) and its place */
  alternativeId: string | null
  alternativeUnits: number | null
  alternativePosition: number | null
  /** 16.9.0: the owner already saw which recommended fields it lacks */
  recommendationsSeenAt: Date | null
  /**
   * The units in play: the item's own, or its group's for an option (1 for money and gift cards), whether givers may
   * take some of them, and how many every giver holds (of the gift, or of any option of the group)
   */
  quantity: number
  partialOk: boolean
  reservedTotal: number
  /** Units held of this gift itself (an option: only its own) and how many givers hold some of it */
  optionReservedTotal: number
  reserverCount: number
  /** The viewer's own units (of the gift, or of every option of its group) */
  heldByViewer: number
  /** Everybody's pledges to a money gift */
  pledgeCount: number
  /** The viewer's own pledge (none when looked up without a viewer) */
  viewerPledgeAmount: number | null
  viewerPledgeNote: string | null
  viewerPledgedAt: Date | null
  ownerId: string
  ownerPublicId: string
  ownerName: string | null
  ownerNickname: string | null
  name: string | null
  price: number | null
  /** Price with discount at the link (information only: budgets count the price) */
  salePrice: number | null
  url: string | null
  store: string | null
  /** Another place to find an item (optional): a link and a shop */
  altUrl: string | null
  altStore: string | null
  notes: string | null
  variant: string | null
  priority: number
  categoryId: number | null
  secondhandOk: boolean
  /** An option's place in its group, as its owner orders them (16.6.1; null on its own) */
  optionPosition: number | null
  photoId: string | null
  /** The item's other photos, in order (the main one is photoId) */
  morePhotoIds: string[]
  received: boolean
  /** The owner removed it while it was claimed (deleted once released) */
  withdrawnAt: Date | null
  createdAt: Date
  updatedAt: Date
  /** The reservation that concerns the viewer: their own, or the one whose split they share (none without a viewer) */
  reserverId: string | null
  reservationQuantity: number | null
  /** A gift card's amount chosen by that giver */
  reservationAmount: number | null
  reserverPublicId: string | null
  reserverName: string | null
  reserverNickname: string | null
  reservationStatus: ReservationStatus | null
  reservationNote: string | null
  /** What the giver really paid for their part (null: the asked price counts) */
  reservationPaidAmount: number | null
  revealGiver: boolean
  reservedAt: Date | null
  /** The viewer accepted a share of this gift */
  viewerIsContributor: boolean
}

/** Which gifts a member is looking for. */
export interface GiftFilter {
  ownerId: string | null
  /** Only the options of one group */
  groupId: string | null
  onlyOwn: boolean
  onlyOthers: boolean
  reservedByViewer: boolean
  search: string | null
  categoryId: number | null
  maxPrice: number | null
  includeReceived: boolean
  /** Leave out other people's gifts that someone else claimed (unless the viewer shares them) */
  hideClaimedByOthers: boolean
  sort: GiftSortOrder
}

export const DEFAULT_GIFT_FILTER: GiftFilter = {
  ownerId: null, groupId: null, onlyOwn: false, onlyOthers: false, reservedByViewer: false, search: null, categoryId: null,
  maxPrice: null, includeReceived: true, hideClaimedByOthers: false, sort: 'priority',
}

/** The editable fields of a gift (the kind is chosen once, when it is created). */
export interface GiftFields {
  kind: GiftKind
  amountMin: number | null
  amountMax: number | null
  quantity: number
  partialOk: boolean
  name: string | null
  price: number | null
  salePrice: number | null
  url: string | null
  store: string | null
  altUrl: string | null
  altStore: string | null
  notes: string | null
  variant: string | null
  priority: number
  categoryId: number | null
  secondhandOk: boolean
  received: boolean
}

/** Where a gift is saved: on its own, in a group of options, or in a set's part and one of its alternatives (16.9.0). */
export interface GiftPlace {
  groupId: string | null
  partId: string | null
  alternativeId: string | null
}
