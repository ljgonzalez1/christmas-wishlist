import type { Gift, GiftGroupRef } from '#shared/contracts/gift'

/** What a grid shows: a gift on its own, or a group's options together in one card. */
export type GiftEntry = { kind: 'gift', key: string, gift: Gift } | { kind: 'group', key: string, group: GiftGroupRef, options: Gift[] }

/** A group's options in their owner's order (16.6.1), then in the order they were added. */
export function sortGroupOptions(options: Gift[]): Gift[] {
  const placeOf = (gift: Gift): number => gift.optionPosition ?? Number.MAX_SAFE_INTEGER
  return [...options].sort((left, right) => placeOf(left) - placeOf(right) || left.createdAt.localeCompare(right.createdAt) || left.id.localeCompare(right.id))
}

/**
 * Options of one group become one entry, where the first of them appears (the list's order is kept); inside it the
 * options go in their owner's order.
 */
export function groupGiftEntries(gifts: Gift[]): GiftEntry[] {
  const entries: GiftEntry[] = []
  const groups = new Map<string, Extract<GiftEntry, { kind: 'group' }>>()
  for (const gift of gifts) {
    if (!gift.group) {
      entries.push({ kind: 'gift', key: gift.id, gift })
      continue
    }
    const known = groups.get(gift.group.id)
    if (known) {
      known.options.push(gift)
      continue
    }
    const entry = { kind: 'group' as const, key: `group-${gift.group.id}`, group: gift.group, options: [gift] }
    groups.set(gift.group.id, entry)
    entries.push(entry)
  }
  return entries.map(entry => (entry.kind === 'group' ? { ...entry, options: sortGroupOptions(entry.options) } : entry))
}

/**
 * 16.14.1: how many gifts people see in these: a group of options or a combined gift counts once, whatever it holds
 * (the same rule as the reminders, the e-mails and the admin's figures).
 */
export function countGiftEntries(gifts: readonly Pick<Gift, 'id' | 'group'>[]): number {
  return new Set(gifts.map(gift => gift.group?.id ?? gift.id)).size
}

/** The lowest and highest price among the options (null when none has a price). */
export function describePriceSpan(options: Gift[]): { min: number, max: number } | null {
  const prices = options.map(option => option.price).filter((price): price is number => price !== null)
  return prices.length ? { min: Math.min(...prices), max: Math.max(...prices) } : null
}
