import { describe, expect, it } from 'vitest'
import type { Gift, MoneyRequest } from '../../shared/contracts/gift'
import { computeOwnShare } from '../../shared/domain/gift-share'
import { describeGiftPresence } from '../../shared/domain/gift-fields'
import { joinPersonNames } from '../../shared/text/person-names'
import { giftCreateSchema, moneyPledgeSchema } from '../../shared/validation/gift'
import { personNameSchema, optionalPersonNameSchema, rawPasswordSchema, verificationCodeSchema } from '../../shared/validation/primitives'
import { compareByOwnCommitment, isGiftCommitted, isGiftOpen } from '../../app/utils/gift-groups'
import { findStepOfField, listSignUpSteps } from '../../app/utils/sign-up-steps'

function buildGift(overrides: Partial<Gift>): Gift {
  return {
    id: 'gift', kind: 'item', money: null, giftCard: null, units: { quantity: 1, partialOk: true, free: 1, held: 0 }, ownerId: 'owner', ownerPublicId: 'a00000000001', ownerName: 'Ana', name: 'Libro', price: 1000, salePrice: null,
    url: null, store: null, altUrl: null, altStore: null, notes: null, variant: null, priority: 3, categoryId: null, secondhandOk: false, photoUrl: null, photos: [], received: false,
    isClaimed: false, isWithdrawn: false, revealedGivers: [], hiddenGivers: 0, reservation: null, group: null, createdAt: '2026-01-01', updatedAt: '2026-01-01',
    ...overrides,
  }
}

function buildMoney(overrides: Partial<MoneyRequest>): MoneyRequest {
  return { min: 0, max: 60000, myPledge: null, otherPledges: null, ...overrides }
}

const NEW_ITEM = { name: 'Bufanda', acknowledgedNoGuarantee: true }

describe('money gifts', () => {
  it('needs the no-guarantee acknowledgement to create any gift', () => {
    expect(giftCreateSchema.safeParse({ name: 'Bufanda' }).success).toBe(false)
    expect(giftCreateSchema.safeParse({ ...NEW_ITEM, acknowledgedNoGuarantee: false }).success).toBe(false)
    expect(giftCreateSchema.safeParse(NEW_ITEM).success).toBe(true)
  })

  it('keeps a range (min ≤ max) and no price for money, and no range for items', () => {
    expect(giftCreateSchema.safeParse({ ...NEW_ITEM, kind: 'money', amountMin: 0, amountMax: 60000 }).success).toBe(true)
    expect(giftCreateSchema.safeParse({ ...NEW_ITEM, kind: 'money', amountMin: 0 }).success).toBe(false)
    expect(giftCreateSchema.safeParse({ ...NEW_ITEM, kind: 'money', amountMin: 70000, amountMax: 60000 }).success).toBe(false)
    expect(giftCreateSchema.safeParse({ ...NEW_ITEM, kind: 'money', amountMin: 0, amountMax: 10, price: 5 }).success).toBe(false)
    expect(giftCreateSchema.safeParse({ ...NEW_ITEM, amountMin: 0, amountMax: 10 }).success).toBe(false)
  })

  it('takes whole, non-negative pledges', () => {
    expect(moneyPledgeSchema.safeParse({ amount: 45000 }).success).toBe(true)
    expect(moneyPledgeSchema.safeParse({ amount: -1 }).success).toBe(false)
    expect(moneyPledgeSchema.safeParse({ amount: 1.5 }).success).toBe(false)
  })

  it('counts only the viewer’s own pledge in their budget', () => {
    expect(computeOwnShare(buildGift({ kind: 'money', money: buildMoney({ myPledge: { amount: 45000, note: null, updatedAt: '' } }) }))).toBe(45000)
    expect(computeOwnShare(buildGift({ kind: 'money', money: buildMoney({ otherPledges: 3 }) }))).toBe(0)
  })

  it('leaves the giver’s available list once pledged (their own copy) and stays open for everybody else', () => {
    const pledged = buildGift({ kind: 'money', money: buildMoney({ myPledge: { amount: 60000, note: null, updatedAt: '' } }) })
    const untouched = buildGift({ kind: 'money', money: buildMoney({}) })
    expect(!isGiftOpen(pledged) && isGiftCommitted(pledged)).toBe(true)
    expect(isGiftOpen(untouched) && !isGiftCommitted(untouched)).toBe(true)
    expect([untouched, pledged].sort(compareByOwnCommitment)[0]).toBe(pledged)
  })

  it('reads an item’s link as its url or shop and a gift card’s only as its url', () => {
    const draft = { name: 'Viaje', price: null, url: null, store: 'Falabella', notes: null, variant: null, categoryId: null, amountMin: 0 }
    expect(describeGiftPresence({ ...draft, kind: 'item' }, false)).toMatchObject({ link: true, store: true, price: false, photo: false })
    expect(describeGiftPresence({ ...draft, kind: 'giftcard' }, false)).toMatchObject({ link: false, store: true, amountMin: true })
  })
})

describe('names, codes and passwords', () => {
  it('trims and collapses person names and refuses blank ones', () => {
    expect(personNameSchema.parse('  María   José ')).toBe('María José')
    expect(personNameSchema.safeParse('   ').success).toBe(false)
    expect(optionalPersonNameSchema.parse('   ')).toBeNull()
    expect(joinPersonNames('Ana', null)).toBe('Ana')
  })

  it('keeps only the six digits of a code', () => {
    expect(verificationCodeSchema.parse('123 456')).toBe('123456')
    expect(verificationCodeSchema.safeParse('12345').success).toBe(false)
  })

  it('never trims passwords (a space may be part of it)', () => {
    expect(rawPasswordSchema.parse(' secreto ')).toBe(' secreto ')
  })
})

describe('sign-up steps', () => {
  it('skips the code step when the admin switched codes off', () => {
    expect(listSignUpSteps(true)).toContain('code')
    expect(listSignUpSteps(false)).not.toContain('code')
    expect(listSignUpSteps(false).at(-1)).toBe('waiting')
  })

  it('sends a server problem back to the step that shows the field', () => {
    expect(findStepOfField('address.city')).toBe('address')
    expect(findStepOfField('passwordConfirm')).toBe('account')
    expect(findStepOfField('shoeSize')).toBe('likes')
    expect(findStepOfField('registrationToken')).toBeNull()
  })
})
