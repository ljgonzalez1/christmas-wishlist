import { describe, expect, it } from 'vitest'
import { describeBudgetStatus } from '../../shared/domain/budget-status'
import { combineBudget, totalByDay } from '../../shared/domain/finance-totals'
import { buildUnrestrictedEditRules, canEditGiftField, EDIT_FIELDS_BY_KIND, findLockedGiftChanges } from '../../shared/domain/gift-edit-rules'
import { ACCOUNT_FIELD_INPUTS, DEFAULT_ACCOUNT_REQUIRED_FIELDS, describeAccountPresence, listMissingFields } from '../../shared/domain/required-fields'
import { isReservedName, reduceName } from '../../shared/text/reserved-names'
import { financeSettingsSchema } from '../../shared/validation/finance'
import { adminGiftViewQuerySchema } from '../../shared/validation/admin-gifts'
import { findStepOfField, PROFILE_STEPS } from '../../app/utils/sign-up-steps'
import { sortGroupOptions } from '../../app/utils/gift-entries'
import type { Gift } from '../../shared/contracts/gift'
import { groupOrderSchema } from '../../shared/validation/gift'

describe('16.6: one budget', () => {
  it('is the initial budget plus incomes minus the other expenses (nothing set: null)', () => {
    expect(combineBudget(null, { income: 0, otherExpenses: 0 })).toBeNull()
    expect(combineBudget(100_000, { income: 0, otherExpenses: 0 })).toBe(100_000)
    expect(combineBudget(100_000, { income: 20_000, otherExpenses: 5_000 })).toBe(115_000)
    // Without an initial budget, incomes alone already make one
    expect(combineBudget(null, { income: 30_000, otherExpenses: 0 })).toBe(30_000)
    expect(combineBudget(-10_000, { income: 0, otherExpenses: 0 })).toBe(-10_000)
  })

  it('judges what is spent against it, also when it is 0 or a debt', () => {
    expect(describeBudgetStatus(115_000, 50_000)).toMatchObject({ state: 'ok', remaining: 65_000 })
    expect(describeBudgetStatus(-10_000, 0).state).toBe('none')
    expect(describeBudgetStatus(-10_000, 5_000)).toMatchObject({ state: 'over', remaining: -15_000 })
  })

  it('accepts a new initial budget, negative or none (null)', () => {
    expect(financeSettingsSchema.safeParse({ initialBudget: 50_000 }).success).toBe(true)
    expect(financeSettingsSchema.safeParse({ initialBudget: -50_000 }).success).toBe(true)
    expect(financeSettingsSchema.safeParse({ initialBudget: null }).success).toBe(true)
    expect(financeSettingsSchema.safeParse({ startingBalance: 1 }).success).toBe(false)
  })

  it('is asked at sign-up, optional unless the admin requires it', () => {
    expect(DEFAULT_ACCOUNT_REQUIRED_FIELDS.initialBudget).toBe(false)
    expect(ACCOUNT_FIELD_INPUTS.initialBudget).toBe('budget')
    const required = { ...DEFAULT_ACCOUNT_REQUIRED_FIELDS, familyNames: false, phone: false, initialBudget: true }
    expect(listMissingFields(describeAccountPresence({}), required)).toEqual(['initialBudget'])
    expect(listMissingFields(describeAccountPresence({ budget: 0 }), required)).toEqual([])
    expect(PROFILE_STEPS.indexOf('budget')).toBeLessThan(PROFILE_STEPS.indexOf('address'))
    expect(findStepOfField('budget')).toBe('budget')
  })
})

describe('16.6: income and expenses per day', () => {
  it('adds each day and keeps the most recent days', () => {
    const entries = [
      { kind: 'income' as const, amount: 100, occurredOn: '2026-11-26' },
      { kind: 'expense' as const, amount: 30, occurredOn: '2026-11-26' },
      { kind: 'expense' as const, amount: 5, occurredOn: '2026-11-28' },
      { kind: 'income' as const, amount: 7, occurredOn: '2026-10-01' },
    ]
    expect(totalByDay(entries, 31)).toEqual([
      { day: '2026-10-01', income: 7, expenses: 0 },
      { day: '2026-11-26', income: 100, expenses: 30 },
      { day: '2026-11-28', income: 0, expenses: 5 },
    ])
    expect(totalByDay(entries, 2).map(day => day.day)).toEqual(['2026-11-26', '2026-11-28'])
  })
})

describe('16.6: reserved names', () => {
  it('refuses names that pass for the staff or for the admin, in any spelling', () => {
    expect(reduceName(' @Santo.Admin ')).toBe('santoadmin')
    expect(isReservedName('Santo Admin', 'santoadmin')).toBe(true)
    expect(isReservedName('santo_admin', 'santoadmin')).toBe(true)
    expect(isReservedName('ADMIN', null)).toBe(true)
    expect(isReservedName('Soporte', null)).toBe(true)
    expect(isReservedName('Bicicleta', 'santoadmin')).toBe(false)
    expect(isReservedName('Santo', 'santoadmin')).toBe(false)
    expect(isReservedName('', 'santoadmin')).toBe(false)
    expect(isReservedName(null, 'santoadmin')).toBe(false)
  })
})

describe('16.6: the admin edits a member gift for them', () => {
  it('may change every field, reserved or not (the givers\' protections stay in the server)', () => {
    const rules = buildUnrestrictedEditRules()
    for (const kind of ['item', 'money', 'giftcard'] as const) {
      expect(EDIT_FIELDS_BY_KIND[kind].every(field => canEditGiftField(rules, kind, field, true))).toBe(true)
    }
    expect(findLockedGiftChanges({ name: 'A', price: 1 }, { name: 'B', price: 2 }, rules, 'item', true)).toEqual([])
  })

  it('previews as a giver unless asked as the owner', () => {
    expect(adminGiftViewQuerySchema.parse({}).as).toBe('giver')
    expect(adminGiftViewQuerySchema.parse({ as: 'owner' }).as).toBe('owner')
    expect(adminGiftViewQuerySchema.safeParse({ as: 'admin' }).success).toBe(false)
  })
})

describe('16.6.1: the owner orders a group of options', () => {
  const buildOption = (id: string, position: number | null, createdAt: string) => ({ id, optionPosition: position, createdAt }) as unknown as Gift

  it('shows the options in the owner\'s order, then the unplaced ones as they were added', () => {
    const sorted = sortGroupOptions([buildOption('a', 2, '2026-01-01'), buildOption('b', 0, '2026-01-03'), buildOption('c', null, '2026-01-02'), buildOption('d', 1, '2026-01-04')])
    expect(sorted.map(gift => gift.id)).toEqual(['b', 'd', 'a', 'c'])
  })

  it('accepts an order of up to 100 options', () => {
    expect(groupOrderSchema.safeParse({ order: ['00000000-0000-4000-8000-000000000001'] }).success).toBe(true)
    expect(groupOrderSchema.safeParse({ order: [] }).success).toBe(false)
    expect(groupOrderSchema.safeParse({ order: ['nope'] }).success).toBe(false)
  })
})
