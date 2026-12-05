import { describe, expect, it } from 'vitest'
import { buildDefaultAmountLimits, isAmountAllowed, normalizeAmountLimits, rescaleAmountLimits } from '../../shared/domain/amount-limits'
import { DEFAULT_CONNECTIVITY, normalizeConnectivity } from '../../shared/domain/connectivity-settings'
import { DEFAULT_GIFT_FIELD_MODES, describeGiftPresence, listHiddenGiftFields, listMissingGiftFields, normalizeGiftFieldModes, readFieldMode } from '../../shared/domain/gift-fields'
import { describeReleaseChoice, describeTakeChoice, resolveSavedQuantity, resolveUnits, type QuantityMode, type UnitsRules } from '../../shared/domain/gift-units'
import { giftCreateSchema } from '../../shared/validation/gift'

describe('field modes of each kind of gift', () => {
  it('starts with the requested defaults', () => {
    expect(DEFAULT_GIFT_FIELD_MODES.money).toEqual({ name: 'off', amountMin: 'optional', notes: 'optional' })
    expect(DEFAULT_GIFT_FIELD_MODES.giftcard).toEqual({ name: 'off', store: 'required', link: 'required', notes: 'optional', amountMin: 'optional', category: 'off' })
  })

  it('keeps earlier true/false settings as required/optional and fills anything missing', () => {
    const modes = normalizeGiftFieldModes({ item: { link: false, photo: true, price: 'nonsense' }, giftcard: { store: 'optional' } })
    expect(modes.item.link).toBe('optional')
    expect(modes.item.photo).toBe('required')
    expect(modes.item.price).toBe('required')
    expect(modes.giftcard.store).toBe('optional')
    expect(modes.money).toEqual(DEFAULT_GIFT_FIELD_MODES.money)
  })

  it('treats fields a kind does not have as hidden', () => {
    expect(readFieldMode(DEFAULT_GIFT_FIELD_MODES, 'money', 'price')).toBe('off')
    expect(listHiddenGiftFields(DEFAULT_GIFT_FIELD_MODES, 'giftcard')).toEqual(['name', 'category'])
  })

  it('asks a gift card for its company and its site by default, and nothing a hidden field would hold', () => {
    const card = { kind: 'giftcard' as const, name: null, price: null, url: null, store: '', notes: null, variant: null, categoryId: null, amountMin: 0 }
    expect(listMissingGiftFields(DEFAULT_GIFT_FIELD_MODES, 'giftcard', describeGiftPresence(card, false))).toEqual(['store', 'link'])
    expect(listMissingGiftFields(DEFAULT_GIFT_FIELD_MODES, 'giftcard', describeGiftPresence({ ...card, store: 'Falabella', url: 'https://www.falabella.com' }, false))).toEqual([])
  })
})

describe('amount limits', () => {
  it('defaults to 100 000 000 CLP as the highest amount of any gift', () => {
    expect(buildDefaultAmountLimits('CLP')).toEqual({ maximum: 100_000_000, moneyDefaultMax: 0, giftcardDefaultMax: 0 })
  })

  it('never lets the default maximums exceed the maximum', () => {
    expect(normalizeAmountLimits({ maximum: 1000, moneyDefaultMax: 5000, giftcardDefaultMax: 500 }, 'CLP')).toEqual({ maximum: 1000, moneyDefaultMax: 0, giftcardDefaultMax: 500 })
  })

  it('accepts an amount saved under a higher maximum until it changes', () => {
    // Saved at 100 M, the admin lowers the maximum to 99 M
    expect(isAmountAllowed(100_000_000, 100_000_000, 99_000_000)).toBe(true)
    expect(isAmountAllowed(100_000_001, 100_000_000, 99_000_000)).toBe(false)
    expect(isAmountAllowed(99_000_000, 100_000_000, 99_000_000)).toBe(true)
  })

  it('converts with the currency', () => {
    expect(rescaleAmountLimits({ maximum: 100_000_000, moneyDefaultMax: 50_000, giftcardDefaultMax: 0 }, 0.1)).toEqual({ maximum: 10_000_000, moneyDefaultMax: 5000, giftcardDefaultMax: 0 })
  })

  it('needs a maximum for money and gift cards and keeps 0 ≤ minimum ≤ maximum', () => {
    const base = { kind: 'money' as const, acknowledgedNoGuarantee: true }
    expect(giftCreateSchema.safeParse({ ...base, amountMin: 0, amountMax: 1000 }).success).toBe(true)
    expect(giftCreateSchema.safeParse({ ...base, amountMin: 2000, amountMax: 1000 }).success).toBe(false)
    expect(giftCreateSchema.safeParse({ ...base, amountMin: -1, amountMax: 1000 }).success).toBe(false)
    expect(giftCreateSchema.safeParse({ ...base, amountMin: 0 }).success).toBe(false)
  })
})

/** The 15 steps of the request, at the level of the rules (the database scenario checks the same with real rows). */
describe('units of one item (multiplier)', () => {
  interface World { quantity: number, holders: Map<string, number>, mode: QuantityMode }
  const readRules = (world: World): UnitsRules => ({ quantityMode: world.mode, partialOk: true })
  const readState = (world: World, viewer: string) => ({
    quantity: world.quantity,
    reservedTotal: [...world.holders.values()].reduce((sum, units) => sum + units, 0),
    heldByViewer: world.holders.get(viewer) ?? 0,
  })
  const take = (world: World, viewer: string, requested?: number): number | null => {
    const choice = describeTakeChoice(readState(world, viewer), readRules(world))
    const units = choice ? resolveUnits(choice, requested) : null
    if (units !== null) world.holders.set(viewer, (world.holders.get(viewer) ?? 0) + units)
    return units
  }
  const release = (world: World, viewer: string, requested?: number): number | null => {
    const choice = describeReleaseChoice(readState(world, viewer), readRules(world))
    const units = choice ? resolveUnits(choice, requested) : null
    if (units === null) return null
    const left = (world.holders.get(viewer) ?? 0) - units
    if (left === 0) world.holders.delete(viewer)
    else world.holders.set(viewer, left)
    return units
  }

  it('follows the requested case step by step', () => {
    const world: World = { quantity: 5, holders: new Map(), mode: 'available' } // 1–2: Z asks for x5
    expect(take(world, 'A', 1)).toBe(1) // 3
    expect(take(world, 'B', 2)).toBe(2) // 4
    world.mode = 'off' // 5
    expect(take(world, 'C', 1)).toBeNull() // 6: C cannot take 1…
    expect(take(world, 'C')).toBe(2) // …only the 2 still free
    expect(release(world, 'B', 1)).toBeNull() // A and B can only give everything back
    expect(release(world, 'A')).toBe(1) // 7
    expect(release(world, 'B')).toBe(2) // 8: 3 free
    expect(take(world, 'C')).toBe(3) // 9: x2 + x3
    expect(world.holders.get('C')).toBe(5)
    expect(release(world, 'C', 2)).toBeNull() // 10: all or nothing
    expect(release(world, 'C')).toBe(5) // 11
    world.mode = 'available' // 12
    expect(take(world, 'D', 4)).toBe(4) // 13
    world.mode = 'off' // 14
    expect(describeTakeChoice(readState(world, 'E'), readRules(world))).toEqual({ min: 1, max: 1, preset: 1 }) // 15: x1 for everyone
  })

  it('takes every free unit by default and lets a giver release part only when allowed', () => {
    const world: World = { quantity: 4, holders: new Map(), mode: 'available' }
    expect(take(world, 'A')).toBe(4)
    expect(release(world, 'A', 1)).toBe(1)
    expect(describeTakeChoice(readState(world, 'B'), { quantityMode: 'available', partialOk: false })).toEqual({ min: 1, max: 1, preset: 1 })
    expect(describeReleaseChoice(readState(world, 'A'), { quantityMode: 'available', partialOk: false })).toEqual({ min: 3, max: 3, preset: 3 })
  })

  it('keeps the saved count while the multiplier is off', () => {
    expect(resolveSavedQuantity(3, 2, 'off')).toBe(2)
    expect(resolveSavedQuantity(3, null, 'off')).toBe(1)
    expect(resolveSavedQuantity(3, 2, 'available')).toBe(3)
  })
})

describe('connectivity settings', () => {
  it('defaults to 3 checks 3 s apart, a 10 min message, 3 s instability notices and a 5 s slow threshold', () => {
    expect(DEFAULT_CONNECTIVITY).toMatchObject({ offlineRetries: 3, offlineRetrySeconds: 3, offlineMessageMinutes: 10, instabilitySeconds: 3, slowMs: 5000 })
  })

  it('replaces values out of range with the defaults', () => {
    expect(normalizeConnectivity({ offlineRetries: 0, slowMs: 2000, instabilitySeconds: 2.5 })).toMatchObject({ offlineRetries: 3, slowMs: 2000, instabilitySeconds: 3 })
  })
})
