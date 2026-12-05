import type { Gift, GiftGroupRef } from '#shared/contracts/gift'
import { buildSetParts, listSetElements } from './gift-sets'

/**
 * A row of the member's list of gifts they give: one gift (no group, one gift), or every element of a combined gift
 * together (16.9.0: its group and its elements in the owner's order).
 */
export interface ReservedEntry {
  key: string
  group: GiftGroupRef | null
  gifts: Gift[]
}

export function groupReservedEntries(gifts: readonly Gift[]): ReservedEntry[] {
  const entries: ReservedEntry[] = []
  const sets = new Map<string, ReservedEntry>()
  for (const gift of gifts) {
    if (gift.group?.kind !== 'set') {
      entries.push({ key: gift.id, group: null, gifts: [gift] })
      continue
    }
    const existing = sets.get(gift.group.id)
    if (existing) existing.gifts.push(gift)
    else {
      const entry = { key: `set-${gift.group.id}`, group: gift.group, gifts: [gift] }
      sets.set(gift.group.id, entry)
      entries.push(entry)
    }
  }
  for (const entry of sets.values()) entry.gifts = listSetElements(buildSetParts(entry.gifts))
  return entries
}
