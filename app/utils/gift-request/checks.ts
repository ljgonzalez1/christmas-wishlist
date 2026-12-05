import { describeGiftPresence, GIFT_FIELD_INPUTS, listMissingGiftFields, listMissingRecommendedFields, readFieldMode, type GiftField } from '#shared/domain/gift-fields'
import { createDeferredMessage } from '#shared/i18n/deferred-messages'
import { collectFieldErrors } from '#shared/validation/field-errors'
import { giftCreateSchema } from '#shared/validation/gift'
import type { DraftEntry, RequestDraft } from './draft'
import { buildEntryRequest } from './requests'
import type { StepId } from './route'
import { isQuantityAsked, type RequestRules } from './visibility'

/**
 * 16.14.0: what keeps each screen of a gift from going on, with the same rules as the form and the server (the shared
 * schema, the admin's required fields, the list's highest amount), only the fields of that screen. Messages are
 * deferred (translated where they are shown).
 */
const ITEM_STORE_FIELDS = ['url', 'store', 'price', 'salePrice', 'altUrl', 'altStore'] as const
const ITEM_DETAIL_FIELDS = ['variant', 'categoryId', 'notes', 'priority', 'secondhandOk'] as const
const CARD_INFO_FIELDS = ['name', 'store', 'url'] as const
const CARD_AMOUNT_FIELDS = ['amountMin', 'amountMax', 'notes', 'categoryId', 'priority'] as const
const STEP_FIELDS: Partial<Record<StepId, readonly string[]>> = {
  itemInfo: ['name', 'photo', 'quantity', 'partialOk'],
  itemStore: ITEM_STORE_FIELDS,
  itemDetails: ITEM_DETAIL_FIELDS,
  moneyAmount: ['name', 'amountMin', 'amountMax', 'notes', 'priority'],
  cardInfo: CARD_INFO_FIELDS,
  cardAmount: CARD_AMOUNT_FIELDS,
  // 16.14.1: the bigger screens of a request of several gifts hold the fields of the two they join
  itemMore: [...ITEM_STORE_FIELDS, ...ITEM_DETAIL_FIELDS],
  cardWhole: [...CARD_INFO_FIELDS, ...CARD_AMOUNT_FIELDS],
}

function checkMaximum(entry: DraftEntry, rules: RequestRules): Record<string, string> {
  const maximum = rules.amountLimits.maximum
  const message = createDeferredMessage('validation.amountOverMaximum', { max: maximum })
  const { price, amountMax } = entry.values
  return {
    ...(price !== null && price > maximum ? { price: message } : {}),
    ...(entry.amountChoice === 'range' && amountMax !== null && amountMax > maximum ? { amountMax: message } : {}),
  }
}

/** Every problem of one gift, by field (the photo counts as present when there is one). */
export function collectEntryErrors(draft: RequestDraft, entry: DraftEntry, rules: RequestRules): Record<string, string> {
  const parsed = giftCreateSchema.safeParse(buildEntryRequest(entry, rules, { kind: 'alone' }))
  const errors: Record<string, string> = parsed.success ? {} : collectFieldErrors(parsed.error)
  const kind = entry.values.kind
  const presence = describeGiftPresence(entry.values, entry.photos.length > 0)
  if (kind !== 'item' && entry.amountChoice === 'surprise') presence.amountMin = true
  for (const field of listMissingGiftFields(rules.giftFieldModes, kind, presence)) errors[GIFT_FIELD_INPUTS[field]] ??= createDeferredMessage('validation.required')
  const asksUnits = kind === 'item' && isQuantityAsked(draft, rules) && entry.values.quantity > 1
  if (asksUnits && draft.mode === 'single' && entry.values.partialOk === null) errors.partialOk = createDeferredMessage('validation.partialChoice')
  return { ...errors, ...checkMaximum(entry, rules) }
}

/** The problems of one screen of a gift (none for screens that are not a gift's). */
export function collectStepErrors(draft: RequestDraft, step: StepId, entry: DraftEntry | null, rules: RequestRules): Record<string, string> {
  const fields = STEP_FIELDS[step]
  if (!fields || !entry) return {}
  const all = collectEntryErrors(draft, entry, rules)
  return Object.fromEntries(Object.entries(all).filter(([field]) => fields.includes(field)))
}

/** The admin's recommended fields this screen leaves empty (the person is reminded once, then may go on). */
export function listStepRecommendations(step: StepId, entry: DraftEntry | null, rules: RequestRules): GiftField[] {
  const fields = STEP_FIELDS[step]
  if (!fields || !entry) return []
  const presence = describeGiftPresence(entry.values, entry.photos.length > 0)
  const kind = entry.values.kind
  return listMissingRecommendedFields(rules.giftFieldModes, kind, presence)
    .filter(field => fields.includes(GIFT_FIELD_INPUTS[field]) || (field === 'link' && fields.includes('store')))
    .filter(field => !(field === 'amountMin' && entry.amountChoice === 'surprise'))
}

/** The recommended fields a whole gift lacks (recorded on it once created, so its editor does not ask again). */
export function listEntryRecommendations(entry: DraftEntry, rules: RequestRules): GiftField[] {
  const presence = describeGiftPresence(entry.values, entry.photos.length > 0)
  return listMissingRecommendedFields(rules.giftFieldModes, entry.values.kind, presence)
}

/** Whether the photo of an item is required (a photo is never asked for money or gift cards). */
export function isPhotoRequired(rules: RequestRules): boolean {
  return readFieldMode(rules.giftFieldModes, 'item', 'photo') === 'required'
}
