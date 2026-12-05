import type { GiftCreate, GiftUpdate } from '#shared/validation/gift'
import type { GiftFields, GiftRecord } from './gift-types'

/** A new gift's fields as sent (the admin's rules are applied afterwards; units start at one). */
export function buildNewGiftFields(input: GiftCreate): GiftFields {
  const isRanged = input.kind !== 'item'
  return {
    kind: input.kind,
    amountMin: isRanged ? input.amountMin ?? 0 : null,
    amountMax: isRanged ? input.amountMax ?? null : null,
    quantity: 1,
    partialOk: true,
    name: input.name ?? null,
    price: isRanged ? null : input.price ?? null,
    salePrice: isRanged ? null : input.salePrice ?? null,
    url: input.url ?? null,
    store: input.store ?? null,
    altUrl: isRanged ? null : input.altUrl ?? null,
    altStore: isRanged ? null : input.altStore ?? null,
    notes: input.notes ?? null,
    variant: input.variant ?? null,
    priority: input.priority,
    categoryId: input.categoryId ?? null,
    secondhandOk: input.secondhandOk,
    received: false,
  }
}

function pick<TValue>(changes: GiftUpdate, field: keyof GiftUpdate, changed: TValue | undefined, current: TValue): TValue {
  return field in changes ? (changed ?? null) as TValue : current
}

/** The saved gift with the edit applied (fields not sent keep their value; units are the ones in play). */
export function mergeGiftFields(current: GiftRecord, changes: GiftUpdate): GiftFields {
  return {
    kind: current.kind,
    amountMin: current.kind === 'item' ? null : pick(changes, 'amountMin', changes.amountMin, current.amountMin) ?? 0,
    amountMax: pick(changes, 'amountMax', changes.amountMax, current.amountMax),
    quantity: current.quantity,
    partialOk: current.partialOk,
    name: pick(changes, 'name', changes.name, current.name),
    price: pick(changes, 'price', changes.price, current.price),
    salePrice: pick(changes, 'salePrice', changes.salePrice, current.salePrice),
    url: pick(changes, 'url', changes.url, current.url),
    store: pick(changes, 'store', changes.store, current.store),
    altUrl: pick(changes, 'altUrl', changes.altUrl, current.altUrl),
    altStore: pick(changes, 'altStore', changes.altStore, current.altStore),
    notes: pick(changes, 'notes', changes.notes, current.notes),
    variant: pick(changes, 'variant', changes.variant, current.variant),
    priority: changes.priority ?? current.priority,
    categoryId: pick(changes, 'categoryId', changes.categoryId, current.categoryId),
    secondhandOk: changes.secondhandOk ?? current.secondhandOk,
    received: changes.received ?? current.received,
  }
}
