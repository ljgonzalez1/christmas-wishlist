import type { Gift, GiftGroupRef } from '#shared/contracts/gift'

/*
 * The member's wishes as the summary shows them (16.11.0, moved here in 16.11.1): each group of options or combined
 * gift together, in the group's own order, and everything the most wanted first.
 */

/** 16.11.0: one wish on its own, or the member's wishes of one group (options, or a combined gift) together. */
export interface WishEntry {
  key: string
  group: GiftGroupRef | null
  gifts: Gift[]
  priority: number
}

/** Most wanted first (the owner's stars), keeping the order they had otherwise. */
export function sortByPriority<TEntry extends { priority: number }>(entries: readonly TEntry[]): TEntry[] {
  return entries.map((entry, index) => ({ entry, index }))
    .sort((first, second) => second.entry.priority - first.entry.priority || first.index - second.index)
    .map(item => item.entry)
}

/** A wish's place in its group: part, choice, then its own place (options use only the last). */
function comparePlace(first: Gift, second: Gift): number {
  return (first.part?.position ?? 0) - (second.part?.position ?? 0)
    || (first.alternative?.position ?? 0) - (second.alternative?.position ?? 0)
    || (first.optionPosition ?? 0) - (second.optionPosition ?? 0)
}

/** The member's wishes as the summary shows them: each group together (in its own order), the most wanted first. */
export function groupWishes(wishes: readonly Gift[]): WishEntry[] {
  const entries: WishEntry[] = []
  const groups = new Map<string, WishEntry>()
  for (const gift of wishes) {
    const known = gift.group ? groups.get(gift.group.id) : undefined
    if (known) {
      known.gifts.push(gift)
      known.priority = Math.max(known.priority, gift.priority)
      continue
    }
    const entry: WishEntry = { key: gift.group?.id ?? gift.id, group: gift.group, gifts: [gift], priority: gift.priority }
    if (gift.group) groups.set(gift.group.id, entry)
    entries.push(entry)
  }
  for (const entry of groups.values()) entry.gifts.sort(comparePlace)
  return sortByPriority(entries)
}
