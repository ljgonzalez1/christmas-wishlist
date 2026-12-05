/**
 * Several units of one item ("x3"). The admin turns the multiplier on (default) or off; the owner says whether givers
 * may take some units or must take all of them. Units already taken are never lost when the rules change:
 *  - multiplier off, or "all together": a giver takes every unit still free and releases everything they hold;
 *  - multiplier on and "some": a giver takes 1 to all free units (all by default) and may release part of theirs.
 * Taking more later adds to the units the giver already holds (one reservation per giver and gift).
 */
export const QUANTITY_MODES = ['available', 'off'] as const
export type QuantityMode = typeof QUANTITY_MODES[number]
export const MAX_GIFT_QUANTITY = 99

export interface UnitsState {
  quantity: number
  /** Units every giver holds, the viewer included */
  reservedTotal: number
  /** Units the viewer holds */
  heldByViewer: number
}

export interface UnitsRules {
  quantityMode: QuantityMode
  partialOk: boolean
}

/** How many units can be chosen: the bounds and the preselected value. */
export interface UnitChoice {
  min: number
  max: number
  preset: number
}

export function countFreeUnits(state: UnitsState): number {
  return Math.max(0, state.quantity - state.reservedTotal)
}

function canTakeSomeUnits(rules: UnitsRules): boolean {
  return rules.quantityMode === 'available' && rules.partialOk
}

/** What a giver may take now (null: nothing is free). */
export function describeTakeChoice(state: UnitsState, rules: UnitsRules): UnitChoice | null {
  const free = countFreeUnits(state)
  if (free === 0) return null
  return canTakeSomeUnits(rules) ? { min: 1, max: free, preset: free } : { min: free, max: free, preset: free }
}

/** What the viewer may give back (null: they hold nothing). */
export function describeReleaseChoice(state: UnitsState, rules: UnitsRules): UnitChoice | null {
  if (state.heldByViewer === 0) return null
  const held = state.heldByViewer
  return canTakeSomeUnits(rules) ? { min: 1, max: held, preset: held } : { min: held, max: held, preset: held }
}

/** The requested count when it fits the choice (missing = the preset), else null. */
export function resolveUnits(choice: UnitChoice, requested: number | undefined): number | null {
  const units = requested ?? choice.preset
  return Number.isInteger(units) && units >= choice.min && units <= choice.max ? units : null
}

/**
 * The units a gift is saved with: a new one starts at 1 while the multiplier is off; an existing one keeps its
 * count while it is off (the field is not shown) and never drops below what givers hold.
 */
export function resolveSavedQuantity(requested: number | undefined, saved: number | null, mode: QuantityMode): number {
  if (mode === 'off') return saved ?? 1
  return requested ?? saved ?? 1
}
