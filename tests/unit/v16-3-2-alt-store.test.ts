import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { findLockedGiftChanges } from '../../shared/domain/claimed-gift-edits'
import { giftCreateSchema, giftUpdateSchema } from '../../shared/validation/gift'
import { buildSubmittedValues, createEmptyGiftForm } from '../../app/utils/gift-form-values'

const RULES = {
  giftFieldModes: {
    item: { name: 'required', price: 'optional', link: 'optional', photo: 'optional', category: 'optional', notes: 'optional', variant: 'optional' },
    money: { name: 'off', amountMin: 'optional', notes: 'optional' },
    giftcard: { name: 'optional', amountMin: 'optional', link: 'optional', store: 'optional', category: 'off', notes: 'optional' },
  },
  quantityMode: 'available',
  amountLimits: { maximum: 100_000_000, moneyDefaultMax: 0, giftcardDefaultMax: 0 },
} as unknown as Parameters<typeof createEmptyGiftForm>[1]

describe('another place to find an item (both optional)', () => {
  const base = { acknowledgedNoGuarantee: true, kind: 'item', name: 'Mochila', price: 50_000 } as const

  it('takes a second link and a second shop, each on its own, with the main link\'s rules', () => {
    expect(giftCreateSchema.safeParse({ ...base, altUrl: 'https://otra.cl/mochila', altStore: 'Paris' }).success).toBe(true)
    expect(giftCreateSchema.safeParse({ ...base, altStore: 'Paris' }).success).toBe(true)
    expect(giftCreateSchema.safeParse({ ...base, altUrl: 'https://otra.cl/mochila' }).success).toBe(true)
    expect(giftCreateSchema.safeParse({ ...base }).success).toBe(true)
    expect(giftCreateSchema.safeParse({ ...base, altUrl: 'javascript:alert(1)' }).success).toBe(false)
    expect(giftCreateSchema.safeParse({ ...base, altStore: 'x'.repeat(81) }).success).toBe(false)
    expect(giftUpdateSchema.safeParse({ altUrl: null, altStore: null }).success).toBe(true)
  })

  it('is sent only for items, and only while the admin shows links', () => {
    const item = { ...createEmptyGiftForm('item', RULES), name: 'Mochila', altUrl: 'https://otra.cl/m', altStore: 'Paris' }
    expect(buildSubmittedValues(item, RULES)).toMatchObject({ altUrl: 'https://otra.cl/m', altStore: 'Paris' })
    const money = { ...createEmptyGiftForm('money', RULES), altUrl: 'https://otra.cl/m', altStore: 'Paris' }
    expect('altUrl' in buildSubmittedValues(money, RULES) || 'altStore' in buildSubmittedValues(money, RULES)).toBe(false)
    const hidden = { ...RULES, giftFieldModes: { ...RULES.giftFieldModes, item: { ...RULES.giftFieldModes.item, link: 'off' } } } as typeof RULES
    expect('altUrl' in buildSubmittedValues(item, hidden)).toBe(false)
  })

  it('a taken gift keeps its links; its shops may still change', () => {
    const saved = { url: 'https://a.cl', altUrl: 'https://b.cl', store: 'A', altStore: 'B' }
    expect(findLockedGiftChanges(saved, { altStore: 'C', store: 'D' })).toEqual([])
    expect(findLockedGiftChanges(saved, { altUrl: 'https://c.cl' })).toEqual(['altUrl'])
  })

  it('the migration only adds two empty columns and their checks', () => {
    const sql = readFileSync('server/assets/migrations/016_04_alternative_store.sql', 'utf8')
    expect(sql).not.toMatch(/\bDROP\b|\bTRUNCATE\b|\bRENAME\b|\bDELETE\b|\bUPDATE\b|ALTER COLUMN/i)
    expect(sql.match(/ADD COLUMN/g)?.length).toBe(2)
  })
})
