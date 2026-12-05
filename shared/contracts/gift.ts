import type { LocalizedText } from '../i18n/locale-codes'
import type { GiftKind, ReservationStatus } from '../constants/statuses'
import type { BudgetSummary } from './spending'
import type { SplitParticipant } from './split'

/** A category's name in every language. */
export type CategoryNames = LocalizedText

export interface Category {
  id: number
  names: CategoryNames
  emoji: string
  sortOrder: number
}

/** Only for the person who reserved (part of) the gift or takes part in that giver's split. */
export interface GiftReservation {
  reservedByMe: boolean
  reserverName: string
  /** Units that giver holds (always 1 for a gift card outside a pack) */
  quantity: number
  /** A gift card's amount chosen by that giver (16.14.0: in a pack, the money or cards' total for all units); null for items */
  amount: number | null
  /** What that giver really paid for their part (null: the asked price, or the card's amount, counts) */
  paidAmount: number | null
  status: ReservationStatus
  note: string | null
  reservedAt: string
  participants: SplitParticipant[]
  /** What the person who reserved still covers (100 % minus accepted shares) of price × units or the card's amount */
  reserverShareBasisPoints: number
  reserverAmount: number
  /** Share still free for new participants */
  freeBasisPoints: number
  /** The reserver chose to reveal themselves to the owner (only shown to the reserver) */
  revealGiver: boolean | null
}

/** The viewer's own part of a money gift ("their copy" of the request). */
export interface MoneyPledge {
  amount: number
  note: string | null
  updatedAt: string
}

/** Units of an item ("x3"); 1 for money and gift cards. */
export interface GiftUnits {
  quantity: number
  /** Givers may take some units (else all the free ones at once) */
  partialOk: boolean
  /** Units still free; null = the viewer may not know (its owner, unless the admin allows it) */
  free: number | null
  /** Units the viewer holds */
  held: number
}

/** A gift card: a card for an amount in this range, claimed once. */
export interface GiftCardRequest {
  min: number
  max: number
}

/**
 * Options: one of its gifts is asked for (or the group's quantity in total). Set (16.8.0): all its elements are
 * given together, a choice part ("A or B") with as many of its elements as it asks for.
 */
export type GiftGroupKind = 'options' | 'set'

/** The group a gift belongs to: options to choose among, or a set given whole (16.8.0). */
export interface GiftGroupRef {
  id: string
  name: string
  kind: GiftGroupKind
}

/** A part of a set (16.8.0): one element (always included) or several to choose from ("A or B"). */
export interface GiftPartRef {
  id: string
  /** What the choice is ("Portaminas"); null when it has no name */
  label: string | null
  position: number
  /** How many of its elements are given (a part with fewer elements asks for all it has) */
  pickMin: number
  pickMax: number
}

/**
 * An alternative of a part (16.9.0): one element ("5 × A") or several sharing its units ("3 among B and C": any mix
 * adding up to them for each set). A part with one alternative always includes it; several make a choice.
 */
export interface GiftAlternativeRef {
  id: string
  position: number
  /** Units of its elements one set takes */
  units: number
}

/** One of the owner's groups (to add an option or an element to it); a set also lists its parts. */
export interface GiftGroupSummary extends GiftGroupRef {
  quantity: number
  partialOk: boolean
  optionCount: number
  parts: (Pick<GiftPartRef, 'id' | 'label'> & { names: string[] })[]
}

/** A money gift: an amount between min and max; every giver gives their own part once ("a copy" each). */
export interface MoneyRequest {
  min: number
  max: number
  myPledge: MoneyPledge | null
  /** Pledges by people other than the viewer; null = the viewer may not know (owners, unless allowed; members, unless the claimed section is shown) */
  otherPledges: number | null
}

/** One photo of an item: its id (to arrange or remove it) and its address. */
export interface GiftPhotoRef {
  id: string
  url: string
}

export interface Gift {
  id: string
  kind: GiftKind
  /** Only for money gifts */
  money: MoneyRequest | null
  /** Only for gift cards */
  giftCard: GiftCardRequest | null
  /** An option's units are its group's: quantity, free and held count every option together */
  units: GiftUnits
  group: GiftGroupRef | null
  /** Its place among its group's options, as the owner orders them (16.6.1; null on its own) */
  optionPosition: number | null
  /** An element of a set: its part (16.8.0) and its alternative in that part (16.9.0); null otherwise */
  part: GiftPartRef | null
  alternative: GiftAlternativeRef | null
  /** Only for its owner (16.9.0): they already saw which recommended fields it lacks (the reminder comes once) */
  recommendationsSeen: boolean
  ownerId: string
  ownerPublicId: string
  ownerName: string
  /** null = saved without a name (the views show a placeholder) */
  name: string | null
  /** Per unit; null = no price (it cannot be split; budgets count it as 0) */
  price: number | null
  /** Per unit, an offer at the link (items with a link and a price only). Information only: budgets count the price */
  salePrice: number | null
  url: string | null
  store: string | null
  /** Another place to find an item (optional, both): a link and a shop */
  altUrl: string | null
  altStore: string | null
  notes: string | null
  variant: string | null
  priority: number
  categoryId: number | null
  secondhandOk: boolean
  photoUrl: string | null
  /** An item's photos in order, the main one (photoUrl) first; empty without photos and for money and gift cards */
  photos: GiftPhotoRef[]
  received: boolean
  /** Nothing is left to give (every unit taken, the card claimed). null = the viewer may not know (its owner, unless the admin allows it) */
  isClaimed: boolean | null
  /** For whoever claimed or shares it: the owner removed it from the list (releasing it deletes it) */
  isWithdrawn: boolean
  /** For the owner: givers named to them (all when the admin allows it, else those who chose to reveal themselves) */
  revealedGivers: string[]
  /** For the owner, only when the admin lets owners see claims: givers not named */
  hiddenGivers: number
  reservation: GiftReservation | null
  createdAt: string
  updatedAt: string
}

/** A member's page: who they are and their visible gifts. */
export interface MemberPage<TMember> {
  user: TMember
  isMe: boolean
  gifts: Gift[]
}

/** A photo added to an item: its id and the gift as it is now. */
export interface GiftPhotoAdded {
  photoId: string
  gift: Gift
}

/** Gifts the viewer reserved or shares, with the spending summary. */
export interface ReservationsPage {
  items: Gift[]
  budget: BudgetSummary
}

export interface SplitAnswerResult {
  /** The gift (now among the viewer's reservations) after accepting; null after rejecting */
  gift: Gift | null
}
