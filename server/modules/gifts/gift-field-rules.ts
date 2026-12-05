import { isAmountAllowed, type AmountLimits } from '#shared/domain/amount-limits'
import { canOwnersSeeClaims, type ClaimPrivacy } from '#shared/domain/claim-privacy'
import {
  describeGiftPresence, GIFT_FIELD_INPUTS, listHiddenGiftFields, listMissingGiftFields, listTouchedGiftFields, type GiftField, type GiftFieldModes,
} from '#shared/domain/gift-fields'
import { resolveSavedQuantity, type QuantityMode } from '#shared/domain/gift-units'
import { createDeferredMessage } from '#shared/i18n/deferred-messages'
import { formatMoney } from '#shared/i18n/money-format'
import type { CurrencyCode } from '#shared/i18n/currencies'
import type { LocaleCode } from '#shared/i18n/locale-codes'
import type { GiftUpdate } from '#shared/validation/gift'
import { ValidationError } from '#server/core/errors/app-errors'
import type { GiftFields, GiftRecord } from './gift-types'

/** The admin's rules a save has to respect (and whether owners may learn that something was claimed). */
export interface GiftSaveRules extends ClaimPrivacy {
  giftFieldModes: GiftFieldModes
  quantityMode: QuantityMode
  amountLimits: AmountLimits
  currency: CurrencyCode
  defaultLocale: LocaleCode
}

/** A hidden field is never written: a new gift leaves it empty (a minimum of 0), an edit keeps what was saved. */
function clearHiddenFields(fields: GiftFields, hidden: readonly GiftField[], saved: GiftRecord | null): GiftFields {
  const cleared = { ...fields }
  const keep = <TKey extends keyof GiftFields>(key: TKey, empty: GiftFields[TKey]): void => {
    cleared[key] = saved ? saved[key as keyof GiftRecord] as GiftFields[TKey] : empty
  }
  if (hidden.includes('name')) keep('name', null)
  if (hidden.includes('price')) {
    keep('price', null)
    keep('salePrice', null)
  }
  if (hidden.includes('notes')) keep('notes', null)
  if (hidden.includes('variant')) keep('variant', null)
  if (hidden.includes('category')) keep('categoryId', null)
  if (hidden.includes('amountMin')) keep('amountMin', 0)
  if (hidden.includes('store')) keep('store', null)
  if (hidden.includes('link')) {
    keep('url', null)
    if (fields.kind === 'item') {
      keep('store', null)
      keep('altUrl', null)
      keep('altStore', null)
    }
  }
  return cleared
}

/**
 * Money has only its name, range and description; a gift card has no price nor variant; neither has units. An
 * item's price with discount goes away with its link or its price (it is the link's offer).
 */
function clearForeignFields(fields: GiftFields): GiftFields {
  if (fields.kind === 'item') return { ...fields, amountMin: null, amountMax: null, salePrice: fields.url && fields.price !== null ? fields.salePrice : null }
  const base = { ...fields, price: null, salePrice: null, altUrl: null, altStore: null, variant: null, quantity: 1, partialOk: true, secondhandOk: false }
  return fields.kind === 'money' ? { ...base, url: null, store: null, categoryId: null } : base
}

function rejectMissing(missing: readonly GiftField[]): void {
  if (!missing.length) return
  const message = createDeferredMessage('validation.required')
  throw new ValidationError(Object.fromEntries(missing.map(field => [GIFT_FIELD_INPUTS[field], message])))
}

/** New or changed amounts stay under the admin's maximum; amounts saved under a higher one stay valid untouched. */
function assertAmountsAllowed(fields: GiftFields, saved: GiftRecord | null, rules: GiftSaveRules): void {
  const { maximum } = rules.amountLimits
  const message = createDeferredMessage('validation.amountOverMaximum', { max: formatMoney(maximum, rules.currency, rules.defaultLocale) })
  const errors: Record<string, ReturnType<typeof createDeferredMessage>> = {}
  if (!isAmountAllowed(fields.price, saved?.price ?? null, maximum)) errors.price = message
  if (fields.salePrice !== null && fields.price !== null && fields.salePrice >= fields.price) errors.salePrice = createDeferredMessage('validation.saleBelowPrice')
  if (!isAmountAllowed(fields.amountMin, saved?.amountMin ?? null, maximum)) errors.amountMin = message
  if (!isAmountAllowed(fields.amountMax, saved?.amountMax ?? null, maximum)) errors.amountMax = message
  if (Object.keys(errors).length) throw new ValidationError(errors)
}

/** A price with discount that was sent but cannot stay (no link, or no price, to go with it) is refused, not lost. */
function assertSalePriceKept(prepared: GiftFields, requested: number | null | undefined): void {
  if (requested !== null && requested !== undefined && prepared.kind === 'item' && prepared.salePrice === null) {
    throw new ValidationError({ salePrice: createDeferredMessage('validation.saleNeedsLink') })
  }
}

/** Several units need the owner's answer: may givers take some, or all of them together? */
function assertUnitsAnswered(fields: GiftFields, partialOk: boolean | null | undefined, wasSingle: boolean): void {
  if (fields.kind === 'item' && fields.quantity > 1 && wasSingle && typeof partialOk !== 'boolean') {
    throw new ValidationError({ partialOk: createDeferredMessage('validation.partialChoice') })
  }
}

export interface NewGiftInput {
  quantity?: number
  partialOk?: boolean | null
}

/** A new gift under the admin's rules (the photo counts as given when one was uploaded). */
export function prepareNewGift(fields: GiftFields, input: NewGiftInput, hasPhoto: boolean, rules: GiftSaveRules): GiftFields {
  const hidden = listHiddenGiftFields(rules.giftFieldModes, fields.kind)
  const quantity = fields.kind === 'item' ? resolveSavedQuantity(input.quantity, null, rules.quantityMode) : 1
  const prepared = clearForeignFields(clearHiddenFields({ ...fields, quantity, partialOk: quantity > 1 ? input.partialOk !== false : true }, hidden, null))
  const isPhotoGiven = hasPhoto && !hidden.includes('photo')
  rejectMissing(listMissingGiftFields(rules.giftFieldModes, prepared.kind, describeGiftPresence(prepared, isPhotoGiven)))
  assertSalePriceKept(prepared, fields.salePrice)
  assertUnitsAnswered(prepared, input.partialOk, true)
  assertAmountsAllowed(prepared, null, rules)
  return prepared
}

/** An edit under the admin's rules: only the fields it touches must be complete. */
export function prepareChangedGift(saved: GiftRecord, merged: GiftFields, changes: GiftUpdate, rules: GiftSaveRules): GiftFields {
  const hidden = listHiddenGiftFields(rules.giftFieldModes, saved.kind)
  const quantity = saved.kind === 'item' ? resolveSavedQuantity(changes.quantity, saved.quantity, rules.quantityMode) : 1
  const partialOk = typeof changes.partialOk === 'boolean' && rules.quantityMode === 'available' ? changes.partialOk : saved.partialOk
  if (quantity < saved.reservedTotal) {
    // Without claim visibility the owner only learns that the count cannot go that low, never how many were taken
    const message = canOwnersSeeClaims(rules) ? createDeferredMessage('errors.unitsTaken', { count: saved.reservedTotal }) : createDeferredMessage('errors.unitsKept')
    throw new ValidationError({ quantity: message })
  }
  const prepared = clearForeignFields(clearHiddenFields({ ...merged, quantity, partialOk }, hidden, saved))
  const touched = listTouchedGiftFields(saved.kind, Object.keys(changes))
  rejectMissing(listMissingGiftFields(rules.giftFieldModes, saved.kind, describeGiftPresence(prepared, saved.photoId !== null), touched))
  assertSalePriceKept(prepared, changes.salePrice)
  assertUnitsAnswered(prepared, changes.partialOk, saved.quantity === 1)
  assertAmountsAllowed(prepared, saved, rules)
  return prepared
}
