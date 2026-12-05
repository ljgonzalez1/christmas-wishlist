import type { Gift } from '#shared/contracts/gift'
import { readEstimateRange } from '#shared/domain/amount-gifts'
import { buildSetParts, describeSetPriceSpan } from './gift-sets'
import { groupWishes, type WishEntry } from './wish-entries'

/**
 * What the member's wishes would cost (16.11.1): a range, never the sum of every option. A wish on its own costs its
 * price times its units (money and gift cards: from their minimum to their maximum); a group of options, the
 * group's units of its cheapest option up to its dearest one ("one of these"); a combined gift, its sets at the
 * cheapest and at the dearest way to choose (optional parts left out at the low end).
 */
export interface MoneyRange {
  min: number
  max: number
}

function estimateSingle(gift: Gift, maximum: number): MoneyRange {
  const range = gift.money ?? gift.giftCard
  // 16.14.0: "Sorpréndeme" (whoever gives chooses) counts its minimum only
  if (range) return readEstimateRange(range, maximum)
  const total = (gift.price ?? 0) * gift.units.quantity
  return { min: total, max: total }
}

function estimateOptions(gifts: readonly Gift[]): MoneyRange {
  const prices = gifts.map(gift => gift.price ?? 0)
  const quantity = gifts[0]?.units.quantity ?? 1
  return { min: Math.min(...prices) * quantity, max: Math.max(...prices) * quantity }
}

function estimateSet(gifts: readonly Gift[], maximum: number): MoneyRange {
  const span = describeSetPriceSpan(buildSetParts([...gifts]), maximum) ?? { min: 0, max: 0 }
  const sets = gifts[0]?.units.quantity ?? 1
  return { min: span.min * sets, max: span.max * sets }
}

/** `maximum`: the list's highest amount (a range up to it is "any amount": its minimum counts). */
export function estimateWishEntry(entry: WishEntry, maximum = Number.POSITIVE_INFINITY): MoneyRange {
  const [first] = entry.gifts
  if (!first) return { min: 0, max: 0 }
  if (!entry.group) return estimateSingle(first, maximum)
  return entry.group.kind === 'set' ? estimateSet(entry.gifts, maximum) : estimateOptions(entry.gifts)
}

/** Every open wish together: how many things were asked for (a group counts once) and their range. */
export function estimateWishes(wishes: readonly Gift[], maximum = Number.POSITIVE_INFINITY): MoneyRange & { count: number } {
  const entries = groupWishes(wishes)
  return entries.reduce((total, entry) => {
    const range = estimateWishEntry(entry, maximum)
    return { count: total.count, min: total.min + range.min, max: total.max + range.max }
  }, { count: entries.length, min: 0, max: 0 })
}
