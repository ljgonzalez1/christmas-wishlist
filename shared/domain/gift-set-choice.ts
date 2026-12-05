/**
 * What a giver gives of a combined gift (a set: 16.8.0; alternatives with units: 16.9.0), shared by the page and the
 * server. A part chooses between alternatives; an alternative is one element ("5 × A") or several sharing its units
 * ("3 among B and C": any mix adding up to 3 for each set). A part asks for between pickMin and pickMax of its
 * alternatives (all of them when it has no more than pickMin: those are simply included). Only what may be chosen now
 * counts: an alternative with no element left cannot be chosen, and a part left without any makes the set ungivable.
 * 16.11.1: a part asking for 0 at least is optional ("maybe D"): the giver may leave it out, it is never included on
 * its own, and when nothing of it is left the set can still be given without it.
 */
export interface SetAlternativeChoice {
  id: string
  units: number
  elements: { id: string, isOffered: boolean }[]
}

export interface SetPartChoice {
  id: string
  pickMin: number
  pickMax: number
  alternatives: SetAlternativeChoice[]
}

export interface PartPicks {
  min: number
  max: number
  /** Every offered alternative goes (nothing to choose) */
  isIncluded: boolean
  /** 16.11.1: the giver may leave the whole part out */
  isOptional: boolean
  /** The alternatives that may be chosen */
  offered: string[]
}

/** Units of one element for ONE set */
export interface SetPick {
  giftId: string
  units: number
}

/** 16.11.1: 'empty' — nothing chosen at all (only optional parts were left out) */
export type SetChoiceResult = { kind: 'valid', items: SetPick[] } | { kind: 'invalid', partId: string | null } | { kind: 'empty' }

function listOfferedElements(alternative: SetAlternativeChoice): string[] {
  return alternative.elements.filter(element => element.isOffered).map(element => element.id)
}

export function describePartPicks(part: SetPartChoice): PartPicks {
  const offered = part.alternatives.filter(alternative => listOfferedElements(alternative).length > 0).map(alternative => alternative.id)
  const min = Math.min(part.pickMin, offered.length)
  const max = Math.min(part.pickMax, offered.length)
  return { min, max, isIncluded: offered.length > 0 && min === offered.length, isOptional: part.pickMin === 0, offered }
}

/** Whether the giver has to share the alternative's units among several elements themselves. */
export function isSharedAlternative(alternative: SetAlternativeChoice): boolean {
  return listOfferedElements(alternative).length > 1
}

/**
 * The units of an alternative for one set, or null when the picks do not add up: an alternative with one element
 * gives it all its units; several share them exactly as picked (every element at most the units, none negative).
 */
function resolveAlternative(alternative: SetAlternativeChoice, picks: ReadonlyMap<string, number>): SetPick[] | null {
  const offered = listOfferedElements(alternative)
  if (offered.length === 1) return [{ giftId: offered[0]!, units: alternative.units }]
  const items = offered.map(giftId => ({ giftId, units: picks.get(giftId) ?? 0 })).filter(item => item.units > 0)
  const total = items.reduce((sum, item) => sum + item.units, 0)
  return total === alternative.units && items.every(item => Number.isInteger(item.units)) ? items : null
}

/** Whether a pick touches an alternative (the giver chose it). */
function isPicked(alternative: SetAlternativeChoice, picks: ReadonlyMap<string, number>): boolean {
  return listOfferedElements(alternative).some(giftId => (picks.get(giftId) ?? 0) > 0)
}

/**
 * The units of every element for ONE set given these picks, or the first part they do not satisfy (null: a pick of
 * no offered element, or negative). In a choice an alternative counts as chosen when any of its elements is picked.
 */
export function resolveSetChoice(parts: SetPartChoice[], picks: readonly SetPick[]): SetChoiceResult {
  const byGift = new Map<string, number>()
  for (const pick of picks) {
    if (!Number.isInteger(pick.units) || pick.units < 0) return { kind: 'invalid', partId: null }
    byGift.set(pick.giftId, (byGift.get(pick.giftId) ?? 0) + pick.units)
  }
  const items: SetPick[] = []
  const known = new Set<string>()
  for (const part of parts) {
    const partPicks = describePartPicks(part)
    if (partPicks.offered.length === 0) {
      if (partPicks.isOptional) continue
      return { kind: 'invalid', partId: part.id }
    }
    const offered = part.alternatives.filter(alternative => partPicks.offered.includes(alternative.id))
    offered.forEach(alternative => listOfferedElements(alternative).forEach(giftId => known.add(giftId)))
    const chosen = partPicks.isIncluded ? offered : offered.filter(alternative => isPicked(alternative, byGift))
    if (chosen.length < partPicks.min || chosen.length > partPicks.max) return { kind: 'invalid', partId: part.id }
    for (const alternative of chosen) {
      const resolved = resolveAlternative(alternative, byGift)
      if (!resolved) return { kind: 'invalid', partId: part.id }
      items.push(...resolved)
    }
  }
  if ([...byGift.entries()].some(([giftId, units]) => units > 0 && !known.has(giftId))) return { kind: 'invalid', partId: null }
  return items.length ? { kind: 'valid', items } : { kind: 'empty' }
}

/** The earlier way of choosing (16.8.0: the elements ticked): each one its alternative's units. */
export function convertChosenElements(parts: SetPartChoice[], chosen: readonly string[]): SetPick[] {
  return parts.flatMap(part => part.alternatives).flatMap(alternative => alternative.elements
    .filter(element => chosen.includes(element.id))
    .map(element => ({ giftId: element.id, units: alternative.units })))
}
