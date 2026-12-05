import { describe, expect, it } from 'vitest'
import { buildGiftEditLocks, describeGiftEditLocks, dropLockedChanges, listFixedOnceSaved } from '../../app/utils/gift-edit-locks'
import { CLAIMED_GIFT_EDITABLE_FIELDS, findLockedGiftChanges as findDefaultLockedChanges } from '../../shared/domain/claimed-gift-edits'
import {
  canEditGiftField, canEditGiftPhotos, DEFAULT_GIFT_EDIT_RULES, EDIT_FIELDS_BY_KIND, findLockedGiftChanges, listEditRuleChoices,
  NEW_GIFT_PHOTO_WINDOW_MS, normalizeGiftEditRules, readChangeRule, type GiftEditRules,
} from '../../shared/domain/gift-edit-rules'
import { DEFAULT_GIFT_FIELD_MODES } from '../../shared/domain/gift-fields'
import { siteSettingsSchema } from '../../shared/validation/admin-site'

const MINUTE_MS = 60_000

function buildRules(change: (rules: GiftEditRules) => void): GiftEditRules {
  const rules = structuredClone(DEFAULT_GIFT_EDIT_RULES)
  change(rules)
  return rules
}

const saved = { name: 'Bicicleta', price: 100000, quantity: 1, url: null, store: 'Lider', notes: 'Roja', variant: 'M', priority: 2, categoryId: 3, groupId: null }

describe('16.5 edit rules: defaults keep the rule of 16.1–16.4', () => {
  it('normalizes nothing stored, garbage and partial values to the defaults', () => {
    expect(normalizeGiftEditRules(undefined)).toEqual(DEFAULT_GIFT_EDIT_RULES)
    expect(normalizeGiftEditRules('x')).toEqual(DEFAULT_GIFT_EDIT_RULES)
    const partial = normalizeGiftEditRules({ item: { price: 'always', name: 'bogus' }, money: null })
    expect(partial.item.price).toBe('always')
    expect(partial.item.name).toBe('unclaimed')
    expect(partial.money).toEqual(DEFAULT_GIFT_EDIT_RULES.money)
  })

  it('never stores "always" for the group (an option somebody chose stays in its group)', () => {
    expect(listEditRuleChoices('group')).toEqual(['unclaimed', 'never'])
    expect(normalizeGiftEditRules({ item: { group: 'always' } }).item.group).toBe('unclaimed')
    expect(normalizeGiftEditRules({ item: { group: 'never' } }).item.group).toBe('never')
  })

  it('leaves editable once reserved exactly the fields of the earlier rule', () => {
    const editable = EDIT_FIELDS_BY_KIND.item.filter(field => canEditGiftField(DEFAULT_GIFT_EDIT_RULES, 'item', field, true))
    expect(editable.sort()).toEqual(['altStore', 'notes', 'priority', 'store', 'variant'])
    expect(CLAIMED_GIFT_EDITABLE_FIELDS).toContain('received')
    expect(EDIT_FIELDS_BY_KIND.item.every(field => canEditGiftField(DEFAULT_GIFT_EDIT_RULES, 'item', field, false))).toBe(true)
  })

  it('refuses the same changes as before through the kept helper', () => {
    expect(findDefaultLockedChanges(saved, { notes: 'Azul', variant: 'L', priority: 3, store: 'Otra', received: true })).toEqual([])
    expect(findDefaultLockedChanges(saved, { name: 'Moto', quantity: 2, price: 1 })).toEqual(['name', 'quantity', 'price'])
    expect(findDefaultLockedChanges(saved, { newGroupName: 'Ruedas' })).toEqual(['newGroupName'])
  })
})

describe('16.5 edit rules: what the admin sets', () => {
  it('lets a reserved gift change a field set to always', () => {
    const rules = buildRules((value) => {
      value.item.price = 'always'
      value.item.photos = 'always'
    })
    expect(findLockedGiftChanges(saved, { price: 120000 }, rules, 'item', true)).toEqual([])
    expect(canEditGiftPhotos(rules, true, 60 * MINUTE_MS)).toBe(true)
  })

  it('fixes a field set to never even while nobody reserved it (an unchanged value passes)', () => {
    const rules = buildRules((value) => {
      value.item.notes = 'never'
      value.item.name = 'never'
    })
    expect(findLockedGiftChanges(saved, { notes: 'Azul', name: 'Bicicleta' }, rules, 'item', false)).toEqual(['notes'])
    expect(readChangeRule(rules, 'item', 'notes')).toBe('never')
    expect(readChangeRule(rules, 'item', 'received')).toBe('always')
  })

  it('locks a field set to unclaimed only once reserved, per kind', () => {
    const rules = buildRules((value) => {
      value.money.notes = 'unclaimed'
    })
    expect(findLockedGiftChanges({ notes: 'a' }, { notes: 'b' }, rules, 'money', false)).toEqual([])
    expect(findLockedGiftChanges({ notes: 'a' }, { notes: 'b' }, rules, 'money', true)).toEqual(['notes'])
    expect(findLockedGiftChanges({ notes: 'a' }, { notes: 'b' }, rules, 'item', true)).toEqual([])
  })

  it('maps every key of a change to its field (both amounts, both unit keys)', () => {
    const rules = buildRules((value) => {
      value.giftcard.amounts = 'never'
      value.item.quantity = 'never'
    })
    expect(findLockedGiftChanges({ amountMin: 0, amountMax: 10 }, { amountMin: 1, amountMax: 20 }, rules, 'giftcard', false)).toEqual(['amountMin', 'amountMax'])
    expect(findLockedGiftChanges({ quantity: 1, partialOk: true }, { partialOk: false }, rules, 'item', false)).toEqual(['partialOk'])
  })

  it('accepts photos of a new item for a few minutes even when they may never change', () => {
    const rules = buildRules((value) => {
      value.item.photos = 'never'
    })
    expect(canEditGiftPhotos(rules, false, 30_000)).toBe(true)
    expect(canEditGiftPhotos(rules, false, NEW_GIFT_PHOTO_WINDOW_MS + 1)).toBe(false)
    expect(canEditGiftPhotos(rules, true, 30_000)).toBe(false)
    expect(canEditGiftPhotos(DEFAULT_GIFT_EDIT_RULES, false, 365 * 24 * 60 * MINUTE_MS)).toBe(true)
  })

  it('validates the setting whole: every field, only its choices', () => {
    const accepted = siteSettingsSchema.safeParse({ giftEditRules: DEFAULT_GIFT_EDIT_RULES })
    expect(accepted.success).toBe(true)
    const withAlwaysGroup = buildRules((value) => {
      (value.item as Record<string, string>).group = 'always'
    })
    expect(siteSettingsSchema.safeParse({ giftEditRules: withAlwaysGroup }).success).toBe(false)
    expect(siteSettingsSchema.safeParse({ giftEditRules: { item: { name: 'never' } } }).success).toBe(false)
  })
})

describe('16.5 edit rules in the gift form', () => {
  const settings = { giftEditRules: DEFAULT_GIFT_EDIT_RULES, giftFieldModes: DEFAULT_GIFT_FIELD_MODES, quantityMode: 'available' as const }

  it('locks nothing while creating, and the reserved fields while editing a taken gift', () => {
    expect(buildGiftEditLocks(settings, null)).toEqual({})
    const locks = buildGiftEditLocks(settings, { kind: 'item', isClaimed: true })
    expect(locks.price).toBe(true)
    expect(locks.notes).toBe(false)
    expect(buildGiftEditLocks(settings, { kind: 'item', isClaimed: null }).price).toBe(false)
    expect(describeGiftEditLocks(settings, { kind: 'item', isClaimed: true })).toEqual({ isFixed: false, isClaimed: true })
  })

  it('names the shown fields that will not change once saved', () => {
    const fixed = { ...settings, giftEditRules: buildRules((value) => {
      value.item.name = 'never'
      value.item.variant = 'never'
      value.giftcard.name = 'never'
    }) }
    expect(listFixedOnceSaved(fixed, 'item')).toEqual(['name', 'variant'])
    // The admin hides the name of gift cards by default: nothing to warn about
    expect(listFixedOnceSaved(fixed, 'giftcard')).toEqual([])
    expect(describeGiftEditLocks(fixed, { kind: 'item', isClaimed: false }).isFixed).toBe(true)
  })

  it('drops from a change only the keys of locked fields', () => {
    expect(dropLockedChanges({ salePrice: null, url: null, received: true }, { salePrice: true, link: false })).toEqual({ url: null, received: true })
  })
})
