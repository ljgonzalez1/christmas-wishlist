import type { GiftKind } from '../constants/statuses'

/**
 * 16.14.0: what is given for an amount the giver chooses, kept on the reservation as the total of its units: a gift
 * card (on its own, always one unit), or money and gift cards that are elements of a pack (a combined gift). Money on
 * its own is pledged instead ("a copy" per giver), never reserved.
 */
export function isGivenForAmount(kind: GiftKind, isInPack: boolean): boolean {
  return kind === 'giftcard' || (kind === 'money' && isInPack)
}

/** The range of the total for several units (each unit inside the gift's own range). */
export function scaleAmountRange(range: { min: number, max: number }, units: number): { min: number, max: number } {
  return { min: range.min * units, max: range.max * units }
}

/**
 * "Sorpréndeme" (16.14.0): from 0 up to the list's highest amount — whoever gives chooses. Shown as "any amount"; an
 * estimate counts only its minimum (0), never the list's highest amount.
 */
export function isOpenAmountRange(range: { min: number, max: number }, maximum: number): boolean {
  return range.min === 0 && range.max >= maximum
}

export function readEstimateRange(range: { min: number, max: number }, maximum: number): { min: number, max: number } {
  return isOpenAmountRange(range, maximum) ? { min: range.min, max: range.min } : { min: range.min, max: Math.max(range.min, range.max) }
}
