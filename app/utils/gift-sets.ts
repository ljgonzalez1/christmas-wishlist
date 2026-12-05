import type { Gift, GiftAlternativeRef, GiftPartRef } from '#shared/contracts/gift'
import { readEstimateRange } from '#shared/domain/amount-gifts'
import { describePartPicks, type SetPartChoice, type SetPick } from '#shared/domain/gift-set-choice'
import { sortGroupOptions } from './gift-entries'

/**
 * A combined gift as the page shows it (sets: 16.8.0; alternatives with units: 16.9.0): its parts in their owner's
 * order, each with its alternatives in order (one element, or several sharing the units), built from the elements
 * themselves (each carries its part and alternative).
 */
export interface SetAlternative extends GiftAlternativeRef {
  elements: Gift[]
}

export interface SetPart extends GiftPartRef {
  alternatives: SetAlternative[]
}

const LAST = Number.MAX_SAFE_INTEGER

export function buildSetParts(elements: Gift[]): SetPart[] {
  const parts = new Map<string, SetPart>()
  for (const element of sortGroupOptions(elements)) {
    const partRef: GiftPartRef = element.part ?? { id: `alone-${element.id}`, label: null, position: LAST, pickMin: 1, pickMax: 1 }
    const part = parts.get(partRef.id) ?? { ...partRef, alternatives: [] }
    const alternativeRef: GiftAlternativeRef = element.alternative ?? { id: `one-${element.id}`, position: LAST, units: 1 }
    const alternative = part.alternatives.find(candidate => candidate.id === alternativeRef.id)
    if (alternative) alternative.elements.push(element)
    else part.alternatives.push({ ...alternativeRef, elements: [element] })
    parts.set(partRef.id, part)
  }
  return [...parts.values()]
    .map(part => ({ ...part, alternatives: [...part.alternatives].sort((left, right) => left.position - right.position) }))
    .sort((left, right) => left.position - right.position)
}

/** Every element of the parts, in their order. */
export function listSetElements(parts: SetPart[]): Gift[] {
  return parts.flatMap(part => part.alternatives.flatMap(alternative => alternative.elements))
}

/** May be chosen now: not withdrawn, not received. */
export function isElementOffered(element: Gift): boolean {
  return !element.isWithdrawn && !element.received
}

export function convertToChoiceParts(parts: SetPart[]): SetPartChoice[] {
  return parts.map(part => ({
    id: part.id, pickMin: part.pickMin, pickMax: part.pickMax,
    alternatives: part.alternatives.map(alternative => ({
      id: alternative.id, units: alternative.units,
      elements: alternative.elements.map(element => ({ id: element.id, isOffered: isElementOffered(element) })),
    })),
  }))
}

/** 16.14.0: money and gift cards of a pack are given for an amount inside their range (an item, for its price). */
export function readElementRange(element: Gift): { min: number, max: number } {
  const range = element.money ?? element.giftCard
  if (element.kind !== 'item' && range) return { min: range.min, max: range.max }
  return { min: element.price ?? 0, max: element.price ?? 0 }
}

/** Whether the giver chooses this element's amount (money or a gift card of a pack). */
export function isAmountElement(element: Gift): boolean {
  return element.kind !== 'item'
}

/** What one alternative costs for one set: its units of the cheapest and of the dearest of its elements. */
function describeAlternativeSpan(alternative: SetAlternative, maximum: number): { min: number, max: number } {
  const ranges = alternative.elements.filter(isElementOffered).map(element => readEstimateRange(readElementRange(element), maximum))
  return { min: Math.min(...ranges.map(range => range.min)) * alternative.units, max: Math.max(...ranges.map(range => range.max)) * alternative.units }
}

/** What one whole set costs: the cheapest and the dearest way to choose (null when no element has a price). */
export function describeSetPriceSpan(parts: SetPart[], maximum = Number.POSITIVE_INFINITY): { min: number, max: number } | null {
  let min = 0
  let max = 0
  const isPriced = listSetElements(parts).some(element => element.price !== null || isAmountElement(element))
  for (const part of parts) {
    const picks = describePartPicks(convertToChoiceParts([part])[0]!)
    const spans = part.alternatives.filter(alternative => picks.offered.includes(alternative.id)).map(alternative => describeAlternativeSpan(alternative, maximum))
    min += spans.map(span => span.min).sort((left, right) => left - right).slice(0, picks.min).reduce((sum, price) => sum + price, 0)
    max += spans.map(span => span.max).sort((left, right) => right - left).slice(0, Math.max(picks.max, 1)).reduce((sum, price) => sum + price, 0)
  }
  return isPriced ? { min, max } : null
}

/**
 * What the picks cost for this many sets (asked prices; 16.14.0: a pack's money and gift cards, for the amount the
 * giver chose for one unit, or their minimum while none is chosen).
 */
export function describePicksTotal(elements: Gift[], items: readonly SetPick[], sets: number, amounts: Readonly<Record<string, number | null>> = {}): number {
  const values = new Map(elements.map(element => [element.id, isAmountElement(element) ? amounts[element.id] ?? readElementRange(element).min : element.price ?? 0]))
  return items.reduce((sum, item) => sum + (values.get(item.giftId) ?? 0) * item.units, 0) * sets
}
