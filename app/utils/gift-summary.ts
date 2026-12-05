import type { Gift, GiftGroupRef } from '#shared/contracts/gift'
import type { ExtraGift } from '#shared/contracts/spending'
import { RESERVATION_STATUSES, type ReservationStatus } from '#shared/constants/statuses'
import { groupReservedEntries } from './reserved-entries'
import { estimateWishes, type MoneyRange } from './wish-estimates'
import { sortByPriority } from './wish-entries'

export { groupWishes, sortByPriority, type WishEntry } from './wish-entries'

/**
 * The summary page and the home page's figures (16.10.0), from data every other page already has: the member's own
 * wishes (never whether somebody gives them: the owner does not know), what they give and their extra gifts.
 * 16.11.0: what they give and what they want go from the most wanted down (the owner's stars), and the wishes of a
 * group (options or a combined gift) are shown together.
 */

/** A column of a summary table (its header; on phones every row turns into a small card and the header steps aside). */
export interface SummaryColumn {
  key: string
  label: string
  /** Right-aligned (amounts) */
  isEnd?: boolean
}

/** How the member stops giving a row from the summary itself; null: from its details (a share in someone's gift). */
export type GivingRelease = 'gift' | 'pledge' | 'set' | null

export interface GivingRow {
  key: string
  /** A combined gift given whole (its elements below), or null for one gift */
  group: GiftGroupRef | null
  gifts: Gift[]
  ownerName: string
  ownerPublicId: string
  /** What counts in the member's budget (their part) */
  share: number
  /** The whole of what they took (every unit, the card's amount); differs from the share when it is split */
  total: number
  isShared: boolean
  /** The member's own stage (null for money and for a share in someone else's gift) */
  status: ReservationStatus | null
  release: GivingRelease
  /** 16.11.0: how much the owner wants it (its highest stars) */
  priority: number
  /** 16.11.0: units taken (whole sets for a combined gift); null for money */
  quantity: number | null
}

export interface SeasonFigures {
  /** Things asked for (16.11.1: a group of options or a combined gift counts once) */
  wishCount: number
  /** 16.11.1: what they would cost, from the cheapest to the dearest way (it was the sum of every option) */
  wishRange: MoneyRange
  givingCount: number
  givingPeople: number
  /** Reserved and not bought yet, plus extra gifts still an idea */
  toBuy: number
  extrasCount: number
  extrasTotal: number
}

/** The wishes still open on the member's own list (received ones are done). */
export function listOpenWishes(gifts: readonly Gift[]): Gift[] {
  return gifts.filter(gift => !gift.received)
}

/** The size or model and the notes, in one line ("Turquoise, EF nib · for my notebook"). */
export function describeGiftDetails(gift: Pick<Gift, 'variant' | 'notes'>): string {
  return [gift.variant, gift.notes].map(text => text?.trim()).filter(Boolean).join(' · ')
}

function computeTotal(gift: Gift, share: number): number {
  if (gift.money) return share
  if (gift.giftCard) return gift.reservation?.amount ?? share
  return (gift.price ?? 0) * (gift.reservation?.quantity ?? 1)
}

function decideRelease(gifts: readonly Gift[], group: GiftGroupRef | null): GivingRelease {
  if (group) return gifts.every(gift => gift.reservation?.reservedByMe) ? 'set' : null
  const gift = gifts[0]
  if (gift?.money) return gift.money.myPledge ? 'pledge' : null
  return gift?.reservation?.reservedByMe ? 'gift' : null
}

function readOwnStatus(gifts: readonly Gift[]): ReservationStatus | null {
  const own = gifts.filter(gift => gift.reservation?.reservedByMe && !gift.money)
  if (!own.length) return null
  // A combined gift is as far as its least advanced element
  const stages = own.map(gift => gift.reservation!.status)
  return RESERVATION_STATUSES.find(status => stages.includes(status)) ?? null
}

/** Units taken: an item's units, whole sets of a combined gift, one card; nothing for money. */
function countTaken(gifts: readonly Gift[], group: GiftGroupRef | null): number | null {
  const first = gifts[0]
  // Money on its own is pledged (16.14.0: a pack's money is taken with the pack, which counts in whole packs)
  if (!first || (first.money && !group)) return null
  if (group) {
    // Every chosen alternative holds its units × sets, maybe spread over its elements ("3 among B and C")
    const alternative = gifts.find(gift => gift.alternative)?.alternative
    if (!alternative) return 1
    const held = gifts.filter(gift => gift.alternative?.id === alternative.id).reduce((sum, gift) => sum + (gift.reservation?.quantity ?? 0), 0)
    return Math.max(1, Math.round(held / Math.max(1, alternative.units)))
  }
  return first.giftCard ? 1 : first.reservation?.quantity ?? 1
}

/** One row per gift the member gives, a combined gift as one row with its elements; the most wanted first. */
export function buildGivingRows(gifts: readonly Gift[], computeShare: (gift: Gift) => number): GivingRow[] {
  return sortByPriority(groupReservedEntries(gifts).map((entry) => {
    const first = entry.gifts[0]!
    const share = entry.gifts.reduce((sum, gift) => sum + computeShare(gift), 0)
    const total = entry.gifts.reduce((sum, gift) => sum + computeTotal(gift, computeShare(gift)), 0)
    return {
      key: entry.key, group: entry.group, gifts: entry.gifts, ownerName: first.ownerName, ownerPublicId: first.ownerPublicId,
      share, total, isShared: total > share, status: readOwnStatus(entry.gifts), release: decideRelease(entry.gifts, entry.group),
      priority: Math.max(...entry.gifts.map(gift => gift.priority)), quantity: countTaken(entry.gifts, entry.group),
    }
  }))
}

/** The season in a few numbers (the home page's card). */
export function summarizeSeason(wishes: readonly Gift[], giving: readonly GivingRow[], extras: readonly ExtraGift[], maximum = Number.POSITIVE_INFINITY): SeasonFigures {
  const wishesEstimate = estimateWishes(listOpenWishes(wishes), maximum)
  // 16.14.1: a combined gift is one row already; options of one group given apart count once too
  const countGiving = (rows: readonly GivingRow[]): number => new Set(rows.map(row => row.group?.id ?? row.gifts[0]?.group?.id ?? row.key)).size
  return {
    wishCount: wishesEstimate.count,
    wishRange: { min: wishesEstimate.min, max: wishesEstimate.max },
    givingCount: countGiving(giving),
    givingPeople: new Set(giving.map(row => row.ownerPublicId)).size,
    toBuy: countGiving(giving.filter(row => row.status === 'reserved')) + extras.filter(extra => extra.status === 'idea').length,
    extrasCount: extras.length,
    extrasTotal: extras.reduce((total, extra) => total + extra.price, 0),
  }
}
