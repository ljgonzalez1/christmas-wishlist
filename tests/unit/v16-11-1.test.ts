import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Gift } from '../../shared/contracts/gift'
import { describePartPicks, resolveSetChoice, type SetPartChoice } from '../../shared/domain/gift-set-choice'
import { gift as englishGift } from '../../shared/i18n/messages/en/gift'
import { gift as spanishGift } from '../../shared/i18n/messages/es/gift'
import { giftUpdateSchema } from '../../shared/validation/gift'
import { setStructureSchema } from '../../shared/validation/gift-sets'
import { buildSetParts, describeSetPriceSpan } from '../../app/utils/gift-sets'
import { estimateWishes } from '../../app/utils/wish-estimates'

/** 16.11.1: options and elements of a combined gift show their photo, name and when they were created. */
const read = (path: string): string => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')

describe('16.11.1 options and combined gifts say when each one was created', () => {
  it('has the text in both languages, with the date', () => {
    expect(spanishGift.createdOn).toContain('{date}')
    expect(englishGift.createdOn).toContain('{date}')
  })

  it('writes the date with the time, in a <time> element', () => {
    const line = read('app/components/gift/GiftCreatedLine.vue')
    expect(line).toContain('formatShortDateTime(createdAt)')
    expect(line).toContain(':datetime="createdAt"')
  })

  it('shows it in a group of options and in a combined gift', () => {
    expect(read('app/components/gift/GiftGroupModal.vue')).toContain('<GiftCreatedLine :created-at="option.createdAt" />')
    expect(read('app/components/gift/sets/GiftSetParts.vue')).toContain('<GiftCreatedLine :created-at="element.createdAt" />')
  })

  it('shows photo, name and date for every element in the combined gift editor, taken out ones too', () => {
    const tag = read('app/components/gift/sets/GiftSetElementTag.vue')
    expect(tag).toContain('<GiftPhoto')
    expect(tag).toContain('<GiftCreatedLine')
    expect(read('app/components/gift/sets/GiftSetEditorChoice.vue')).toContain('<GiftSetElementTag :gift="elements.get(giftId)" />')
    expect(read('app/components/gift/sets/GiftSetRemovedList.vue')).toContain('<GiftSetElementTag')
    expect(read('app/components/gift/sets/GiftSetEditor.vue')).not.toContain('names.get(')
  })

  it('labels the minimum, maximum and units on screen', () => {
    const head = read('app/components/gift/sets/GiftSetEditorPartHead.vue')
    expect(head).toContain(':for="`${ids}-min`"')
    expect(head).toContain(':for="`${ids}-max`"')
    expect(read('app/components/gift/sets/GiftSetEditorChoice.vue')).toContain(':for="`${ids}-units`"')
  })
})

function buildGift(overrides: Partial<Gift>): Gift {
  return {
    id: 'gift', kind: 'item', money: null, giftCard: null, units: { quantity: 1, partialOk: true, free: null, held: 0 }, group: null, optionPosition: null,
    part: null, alternative: null, recommendationsSeen: false, ownerId: 'owner', ownerPublicId: 'a00000000001', ownerName: 'María', name: 'Libro', price: 10000,
    salePrice: null, url: null, store: null, altUrl: null, altStore: null, notes: null, variant: null, priority: 1, categoryId: null, secondhandOk: false,
    photoUrl: null, photos: [], received: false, isClaimed: null, isWithdrawn: false, revealedGivers: [], hiddenGivers: 0, reservation: null,
    createdAt: '2026-12-01', updatedAt: '2026-12-01', ...overrides,
  }
}

const UUID = (digit: number): string => `00000000-0000-4000-8000-00000000000${digit}`

describe('16.11.1 optional parts of a combined gift', () => {
  const parts: SetPartChoice[] = [
    { id: 'pencil', pickMin: 1, pickMax: 1, alternatives: [{ id: 'a', units: 1, elements: [{ id: 'A', isOffered: true }] }, { id: 'b', units: 1, elements: [{ id: 'B', isOffered: true }] }] },
    { id: 'notebook', pickMin: 1, pickMax: 1, alternatives: [{ id: 'c', units: 1, elements: [{ id: 'C', isOffered: true }] }] },
    { id: 'maybe', pickMin: 0, pickMax: 1, alternatives: [{ id: 'd', units: 1, elements: [{ id: 'D', isOffered: true }] }, { id: 'e', units: 1, elements: [{ id: 'E', isOffered: true }] }] },
  ]

  it('(A or B) + C + (maybe D or maybe E)', () => {
    expect(describePartPicks(parts[2]!)).toMatchObject({ min: 0, max: 1, isIncluded: false, isOptional: true })
    expect(resolveSetChoice(parts, [{ giftId: 'A', units: 1 }])).toEqual({ kind: 'valid', items: [{ giftId: 'A', units: 1 }, { giftId: 'C', units: 1 }] })
    expect(resolveSetChoice(parts, [{ giftId: 'B', units: 1 }, { giftId: 'E', units: 1 }]).kind).toBe('valid')
    expect(resolveSetChoice(parts, [{ giftId: 'D', units: 1 }])).toEqual({ kind: 'invalid', partId: 'pencil' })
    expect(resolveSetChoice(parts, [{ giftId: 'A', units: 1 }, { giftId: 'D', units: 1 }, { giftId: 'E', units: 1 }])).toEqual({ kind: 'invalid', partId: 'maybe' })
  })

  it('an optional single element is never included on its own, and a missing one does not block the set', () => {
    const single: SetPartChoice = { id: 'only', pickMin: 0, pickMax: 1, alternatives: [{ id: 'z', units: 1, elements: [{ id: 'Z', isOffered: true }] }] }
    expect(describePartPicks(single)).toMatchObject({ isIncluded: false, isOptional: true })
    expect(resolveSetChoice([single], [])).toEqual({ kind: 'empty' })
    const gone: SetPartChoice = { ...single, alternatives: [{ id: 'z', units: 1, elements: [{ id: 'Z', isOffered: false }] }] }
    expect(resolveSetChoice([parts[1]!, gone], []).kind).toBe('valid')
  })

  it('accepts optional parts but keeps one that always goes', () => {
    const optional = { label: null, pickMin: 0, pickMax: 1, alternatives: [{ units: 1, giftIds: [UUID(1)] }] }
    const required = { label: null, pickMin: 1, pickMax: 1, alternatives: [{ units: 1, giftIds: [UUID(2)] }] }
    expect(setStructureSchema.safeParse({ kind: 'set', parts: [required, optional] }).success).toBe(true)
    expect(setStructureSchema.safeParse({ kind: 'set', parts: [optional] }).success).toBe(false)
    expect(setStructureSchema.safeParse({ kind: 'set', parts: [{ ...optional, pickMin: -1 }, required] }).success).toBe(false)
  })

  it('a new element may join a set in an optional part of its own', () => {
    expect(giftUpdateSchema.safeParse({ groupId: UUID(3), optionalPart: true }).success).toBe(true)
    expect(giftUpdateSchema.safeParse({ optionalPart: true }).success).toBe(false)
    expect(giftUpdateSchema.safeParse({ groupId: UUID(3), partId: UUID(4), optionalPart: true }).success).toBe(false)
  })

  it('costs from the cheapest choice without optional parts up to the dearest with them', () => {
    const set = { id: 'set', name: 'Útiles', kind: 'set' as const }
    const buildPartRef = (id: string, position: number, pickMin: number) => ({ id, label: null, position, pickMin, pickMax: 1 })
    const elements = [
      buildGift({ id: 'a', group: set, price: 1000, part: buildPartRef('p1', 0, 1), alternative: { id: 'a1', position: 0, units: 1 } }),
      buildGift({ id: 'b', group: set, price: 3000, part: buildPartRef('p1', 0, 1), alternative: { id: 'a2', position: 1, units: 1 } }),
      buildGift({ id: 'd', group: set, price: 500, part: buildPartRef('p2', 1, 0), alternative: { id: 'a3', position: 0, units: 1 } }),
    ]
    expect(describeSetPriceSpan(buildSetParts(elements))).toEqual({ min: 1000, max: 3500 })
  })
})

describe('16.11.1 what I ask for is a range', () => {
  it('a group of options costs one of them, a combined gift as chosen, never everything added up', () => {
    const colors = { id: 'colors', name: 'Cartera', kind: 'options' as const }
    const set = { id: 'set', name: 'Útiles', kind: 'set' as const }
    const wishes = [
      buildGift({ id: 'book', price: 20000 }),
      buildGift({ id: 'brown', group: colors, price: 30000 }),
      buildGift({ id: 'black', group: colors, price: 40000 }),
      buildGift({ id: 'a', group: set, price: 1000, part: { id: 'p1', label: null, position: 0, pickMin: 1, pickMax: 1 }, alternative: { id: 'a1', position: 0, units: 1 } }),
      buildGift({ id: 'b', group: set, price: 2000, part: { id: 'p1', label: null, position: 0, pickMin: 1, pickMax: 1 }, alternative: { id: 'a2', position: 1, units: 1 } }),
      buildGift({ id: 'cash', kind: 'money', price: null, money: { min: 10000, max: 50000, myPledge: null, otherPledges: null } }),
    ]
    expect(estimateWishes(wishes)).toEqual({ count: 4, min: 20000 + 30000 + 1000 + 10000, max: 20000 + 40000 + 2000 + 50000 })
  })

  it('shows the range on the summary and the home page', () => {
    expect(read('app/components/summary/SummaryWishesCard.vue')).toContain('formatMoneyRange(estimate)')
    expect(read('app/components/home/HomeSummaryCard.vue')).toContain('formatMoneyRange(figures.wishRange)')
  })
})
