import type { PublicSettings } from '#shared/contracts/settings'
import { readFieldMode, type GiftField } from '#shared/domain/gift-fields'
import { isQuestionShown } from '#shared/domain/gift-request-modes'
import type { GiftKind } from '#shared/constants/statuses'
import { findEntryGroup, type DraftEntry, type RequestDraft } from './draft'

/**
 * 16.14.0: which questions of the request are asked, from the admin's settings: the fields of each kind
 * (giftFieldModes), the request's own questions (giftRequestModes) and the multiplier. A step whose every question is
 * hidden is skipped, and its dot is never shown.
 */
export type RequestRules = Pick<PublicSettings, 'giftFieldModes' | 'giftRequestModes' | 'quantityMode' | 'amountLimits'>

export function isFieldShown(rules: RequestRules, kind: GiftKind, field: GiftField): boolean {
  return readFieldMode(rules.giftFieldModes, kind, field) !== 'off'
}

/** Its own units: a gift on its own, an option of a pack or of a group without repetition (never a group of options). */
export function isQuantityAsked(draft: RequestDraft, rules: RequestRules): boolean {
  if (rules.quantityMode !== 'available') return false
  if (draft.mode === 'single' || draft.mode === 'pack') return true
  return draft.mode === 'options' && isOptionsPack(draft)
}

/** A group of options without repetition (several of them, each once) is made as a pack with one choice. */
export function isOptionsPack(draft: RequestDraft): boolean {
  return draft.mode === 'options' && draft.options.choice === 'new' && draft.options.total > 1 && !draft.options.repeat
}

/** "¿Es indispensable?": an entry of a pack, or of one of its groups, that goes all together. */
export function isOptionalityAsked(draft: RequestDraft, rules: RequestRules, entry: DraftEntry): boolean {
  if (draft.mode !== 'pack' || !isQuestionShown(rules.giftRequestModes, 'optionality')) return false
  const group = findEntryGroup(draft, entry.key)
  return (group ? group.rule.mode : draft.pack.rule.mode) === 'all'
}

/** How many cards of a gift card inside a pack (a provisional question, hidden by default). */
export function isCardUnitsAsked(draft: RequestDraft, rules: RequestRules): boolean {
  return draft.mode === 'pack' && isQuestionShown(rules.giftRequestModes, 'giftcardUnits')
}

/** The amount method ("Sorpréndeme" or a range) for money and gift cards. */
export function isAmountChoiceAsked(rules: RequestRules): boolean {
  return isQuestionShown(rules.giftRequestModes, 'amountChoice')
}

export function isItemInfoShown(draft: RequestDraft, rules: RequestRules, entry: DraftEntry): boolean {
  return isFieldShown(rules, 'item', 'name') || isFieldShown(rules, 'item', 'photo') || isQuantityAsked(draft, rules)
    || isOptionalityAsked(draft, rules, entry)
}

/** Link and shop, price, its discount and a second shop all depend on the link or the price being asked. */
export function isItemStoreShown(rules: RequestRules): boolean {
  return isFieldShown(rules, 'item', 'link') || isFieldShown(rules, 'item', 'price')
}

export function isCardInfoShown(draft: RequestDraft, rules: RequestRules, entry: DraftEntry): boolean {
  return isFieldShown(rules, 'giftcard', 'name') || isFieldShown(rules, 'giftcard', 'store') || isFieldShown(rules, 'giftcard', 'link')
    || isCardUnitsAsked(draft, rules) || isOptionalityAsked(draft, rules, entry)
}
