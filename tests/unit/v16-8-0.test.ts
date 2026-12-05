import { describe, expect, it } from 'vitest'
import type { Gift, GiftPartRef } from '../../shared/contracts/gift'
import { describePartPicks, resolveSetChoice, type SetPartChoice } from '../../shared/domain/gift-set-choice'
import { setClaimSchema, setStructureSchema } from '../../shared/validation/gift-sets'
import { giftCreateSchema, giftUpdateSchema } from '../../shared/validation/gift'
import { findLockedGiftChanges, buildUnrestrictedEditRules } from '../../shared/domain/gift-edit-rules'
import { buildSetParts, describeSetPriceSpan } from '../../app/utils/gift-sets'

/** 16.8.0: sets — a pencil case: pencil A or B + leads C + eraser D + one or two of E/F, given whole. */
const ID = (index: number): string => `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`

/** 16.8.0 parts as 16.9.0 sees them: every element its own alternative of one unit. */
function buildPart(id: string, pickMin: number, pickMax: number, elements: { id: string, isOffered: boolean }[]): SetPartChoice {
  return { id, pickMin, pickMax, alternatives: elements.map(element => ({ id: `alt-${element.id}`, units: 1, elements: [element] })) }
}
const listOffered = (...ids: string[]) => ids.map(id => ({ id, isOffered: true }))
const listPicks = (...ids: string[]) => ids.map(giftId => ({ giftId, units: 1 }))
const buildGiven = (...ids: string[]) => ({ kind: 'valid', items: listPicks(...ids) })

const pencil = buildPart('p1', 1, 1, listOffered('A', 'B'))
const leads = buildPart('p2', 1, 1, listOffered('C'))
const eraser = buildPart('p3', 1, 1, listOffered('D'))
const colors = buildPart('p4', 1, 2, listOffered('E', 'F'))
const pencilCase = [pencil, leads, eraser, colors]

describe('16.8.0 what a giver gives of a set', () => {
  it('includes what is always included and the choices made', () => {
    expect(resolveSetChoice(pencilCase, listPicks('A', 'E'))).toEqual(buildGiven('A', 'C', 'D', 'E'))
    expect(resolveSetChoice(pencilCase, listPicks('B', 'E', 'F'))).toEqual(buildGiven('B', 'C', 'D', 'E', 'F'))
  })

  it('asks for at least one of each choice and no more than its maximum', () => {
    expect(resolveSetChoice(pencilCase, listPicks('E'))).toEqual({ kind: 'invalid', partId: 'p1' })
    expect(resolveSetChoice(pencilCase, listPicks('A', 'B', 'E'))).toEqual({ kind: 'invalid', partId: 'p1' })
    expect(resolveSetChoice(pencilCase, listPicks('A'))).toEqual({ kind: 'invalid', partId: 'p4' })
    expect(resolveSetChoice(pencilCase, listPicks('A', 'E', 'X'))).toEqual({ kind: 'invalid', partId: null })
  })

  it('counts only what may be chosen now (a part left with nothing cannot be given)', () => {
    const withdrawnB = buildPart('p1', 1, 1, [{ id: 'A', isOffered: true }, { id: 'B', isOffered: false }])
    expect(describePartPicks(withdrawnB)).toEqual({ min: 1, max: 1, isIncluded: true, isOptional: false, offered: ['alt-A'] })
    expect(resolveSetChoice([withdrawnB, colors], listPicks('E'))).toEqual(buildGiven('A', 'E'))
    const gone = buildPart('p3', 1, 1, [{ id: 'D', isOffered: false }])
    expect(resolveSetChoice([pencil, gone], listPicks('A'))).toEqual({ kind: 'invalid', partId: 'p3' })
    // "Both of two" is simply included
    expect(describePartPicks({ ...colors, pickMin: 2 }).isIncluded).toBe(true)
  })
})

describe('16.8.0 sets on the page', () => {
  const buildElement = (id: string, part: GiftPartRef, price: number | null, position: number) => ({
    id, part, alternative: { id: `alt-${id}`, position, units: 1 }, price, optionPosition: 0, createdAt: '2026-12-01', isWithdrawn: false, received: false,
  }) as unknown as Gift
  const p1 = { id: 'p1', label: 'Portaminas', position: 0, pickMin: 1, pickMax: 1 }
  const p2 = { id: 'p2', label: null, position: 1, pickMin: 1, pickMax: 1 }
  const p4 = { id: 'p4', label: 'Color', position: 2, pickMin: 1, pickMax: 2 }
  const elements = [
    buildElement('E', p4, 500, 4), buildElement('A', p1, 3000, 0), buildElement('C', p2, 1000, 2), buildElement('B', p1, 5000, 1), buildElement('F', p4, 700, 5),
  ]

  it('rebuilds the parts in their owner\'s order, each with its elements in order', () => {
    expect(buildSetParts(elements).map(part => [part.id, part.alternatives.flatMap(alternative => alternative.elements.map(element => element.id))])).toEqual([['p1', ['A', 'B']], ['p2', ['C']], ['p4', ['E', 'F']]])
  })

  it('costs from the cheapest to the dearest choice', () => {
    expect(describeSetPriceSpan(buildSetParts(elements))).toEqual({ min: 3000 + 1000 + 500, max: 5000 + 1000 + 700 + 500 })
  })
})

describe('16.8.0 requests', () => {
  it('a set is made of parts with 1–20 picks each; a claim sends the chosen elements', () => {
    const part = { label: 'Portaminas', pickMin: 1, pickMax: 1, giftIds: [ID(1), ID(2)] }
    expect(setStructureSchema.safeParse({ kind: 'set', parts: [part] }).success).toBe(true)
    expect(setStructureSchema.safeParse({ kind: 'set', parts: [{ ...part, pickMin: 0 }] }).success).toBe(false)
    expect(setStructureSchema.safeParse({ kind: 'options' }).success).toBe(true)
    expect(setClaimSchema.safeParse({ sets: 1, chosen: [ID(1)] }).success).toBe(true)
    expect(setClaimSchema.safeParse({ sets: 0, chosen: [] }).success).toBe(false)
  })

  it('a gift joins a set as an item, in a part of that set (never a part without its set)', () => {
    const base = { kind: 'item', name: 'Goma', acknowledgedNoGuarantee: true }
    expect(giftCreateSchema.safeParse({ ...base, newGroupName: 'Estuche', newGroupKind: 'set' }).success).toBe(true)
    expect(giftCreateSchema.safeParse({ ...base, groupId: ID(9), partId: ID(3) }).success).toBe(true)
    expect(giftCreateSchema.safeParse({ ...base, partId: ID(3) }).success).toBe(false)
    expect(giftUpdateSchema.safeParse({ groupId: ID(9), partId: null }).success).toBe(true)
  })

  it('moving an element between parts is a change of its group (locked like one)', () => {
    const rules = buildUnrestrictedEditRules()
    expect(findLockedGiftChanges({ partId: ID(3) }, { partId: ID(4) }, rules, 'item', true)).toEqual([])
  })
})
