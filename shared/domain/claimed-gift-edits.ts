import { DEFAULT_GIFT_EDIT_RULES, findLockedGiftChanges as findRefusedChanges } from './gift-edit-rules'

/**
 * The rule of 16.1–16.4 (kept for whoever still imports it): once somebody claimed a gift, its owner may only change
 * the description, the size or model, how much they want it and the shops (main and alternative); marking it as
 * received is always allowed. Since 16.5 the admin sets this per kind and field: shared/domain/gift-edit-rules.ts.
 */
export const CLAIMED_GIFT_EDITABLE_FIELDS = ['notes', 'variant', 'priority', 'store', 'altStore', 'received'] as const

/** The fields of a change that a claimed gift refuses under the default rules (only those that really change a value). */
export function findLockedGiftChanges(current: Readonly<Record<string, unknown>>, changes: Readonly<Record<string, unknown>>): string[] {
  return findRefusedChanges(current, changes, DEFAULT_GIFT_EDIT_RULES, 'item', true)
}
