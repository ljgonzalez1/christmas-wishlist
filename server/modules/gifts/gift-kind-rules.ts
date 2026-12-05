import { isGivenForAmount as isAmountKind } from '#shared/domain/amount-gifts'
import { createDeferredMessage } from '#shared/i18n/deferred-messages'
import { ValidationError } from '#server/core/errors/app-errors'
import type { GiftFields, GiftRecord } from './gift-types'

/** Someone committed to it: units reserved of it (an item, an option, a gift card) or at least one pledge (money). */
export function isGiftHeld(gift: GiftRecord): boolean {
  return gift.optionReservedTotal > 0 || gift.pledgeCount > 0
}

/** 16.14.0: a gift card, or money or a gift card of a pack: claimed for an amount kept on the reservation. */
export function isGivenForAmount(gift: Pick<GiftRecord, 'kind' | 'groupKind'>): boolean {
  return isAmountKind(gift.kind, gift.groupKind === 'set')
}

/** Money on its own: pledged by each giver ("a copy" each), never reserved (16.14.0: a pack's money is reserved). */
export function isPledgedMoney(gift: Pick<GiftRecord, 'kind' | 'groupId'>): boolean {
  return gift.kind === 'money' && gift.groupId === null
}

/** Money and gift cards keep a range (0 ≤ min ≤ max, max ≥ 1), no price and one unit; an item never has a range. */
export function assertKindFields(fields: GiftFields): void {
  const rangeError = createDeferredMessage('validation.moneyRange')
  if (fields.kind === 'item') {
    if (fields.amountMin !== null || fields.amountMax !== null) throw new ValidationError({ amountMin: rangeError })
    return
  }
  if (fields.amountMax === null || fields.amountMax < 1) throw new ValidationError({ amountMax: createDeferredMessage('validation.amountMaxRequired') })
  if (fields.amountMin === null || fields.amountMin > fields.amountMax) throw new ValidationError({ amountMin: rangeError })
  if (fields.price !== null) throw new ValidationError({ price: createDeferredMessage('validation.moneyNoPrice') })
}
