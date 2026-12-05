import { describe, expect, it } from 'vitest'
import type { Gift } from '../../shared/contracts/gift'
import { convertChosenElements, resolveSetChoice, type SetPartChoice } from '../../shared/domain/gift-set-choice'
import { ADMIN_MAIL_LIMIT, computeCountEnd, computeWindowStart, describeMailAllowance, findBlockStart } from '../../shared/domain/member-mail-limits'
import { DEFAULT_GIFT_FIELD_MODES, describeGiftPresence, listMissingGiftFields, listMissingRecommendedFields, normalizeGiftFieldModes } from '../../shared/domain/gift-fields'
import { setClaimSchema, setStructureSchema } from '../../shared/validation/gift-sets'
import { adminMailSchema } from '../../shared/validation/member-mails'
import { invitationAcceptSchema } from '../../shared/validation/invitations'
import { buildSetParts, describePicksTotal, describeSetPriceSpan } from '../../app/utils/gift-sets'
import { buildStructure, createDraft, moveDraftElement } from '../../app/utils/gift-set-draft'
import { groupReservedEntries } from '../../app/utils/reserved-entries'
import { summarizeSetProgress } from '../../app/composables/set-progress'

/** 16.9.0: (5 × A or 3 among B and C) + D + E + (1 × H or 1 × F). */
const listOffered = (...ids: string[]) => ids.map(id => ({ id, isOffered: true }))
const combined: SetPartChoice[] = [
  { id: 'pencils', pickMin: 1, pickMax: 1, alternatives: [{ id: '5A', units: 5, elements: listOffered('A') }, { id: '3BC', units: 3, elements: listOffered('B', 'C') }] },
  { id: 'd', pickMin: 1, pickMax: 1, alternatives: [{ id: 'D', units: 1, elements: listOffered('D') }] },
  { id: 'e', pickMin: 1, pickMax: 1, alternatives: [{ id: 'E', units: 1, elements: listOffered('E') }] },
  { id: 'book', pickMin: 1, pickMax: 1, alternatives: [{ id: 'H', units: 1, elements: listOffered('H') }, { id: 'F', units: 1, elements: listOffered('F') }] },
]

describe('16.9.0 alternatives with units', () => {
  it('5 × A, or 3 shared among B and C; D and E always; H or F', () => {
    expect(resolveSetChoice(combined, [{ giftId: 'A', units: 5 }, { giftId: 'H', units: 1 }])).toEqual({
      kind: 'valid', items: [{ giftId: 'A', units: 5 }, { giftId: 'D', units: 1 }, { giftId: 'E', units: 1 }, { giftId: 'H', units: 1 }],
    })
    expect(resolveSetChoice(combined, [{ giftId: 'B', units: 2 }, { giftId: 'C', units: 1 }, { giftId: 'F', units: 1 }])).toEqual({
      kind: 'valid', items: [{ giftId: 'B', units: 2 }, { giftId: 'C', units: 1 }, { giftId: 'D', units: 1 }, { giftId: 'E', units: 1 }, { giftId: 'F', units: 1 }],
    })
    expect(resolveSetChoice(combined, [{ giftId: 'B', units: 3 }, { giftId: 'F', units: 1 }]).kind).toBe('valid')
  })

  it('refuses a mix that does not add up, both alternatives, or no choice', () => {
    expect(resolveSetChoice(combined, [{ giftId: 'B', units: 2 }, { giftId: 'C', units: 2 }, { giftId: 'H', units: 1 }])).toEqual({ kind: 'invalid', partId: 'pencils' })
    expect(resolveSetChoice(combined, [{ giftId: 'B', units: 1 }, { giftId: 'H', units: 1 }])).toEqual({ kind: 'invalid', partId: 'pencils' })
    expect(resolveSetChoice(combined, [{ giftId: 'A', units: 5 }, { giftId: 'B', units: 3 }, { giftId: 'H', units: 1 }])).toEqual({ kind: 'invalid', partId: 'pencils' })
    expect(resolveSetChoice(combined, [{ giftId: 'A', units: 5 }])).toEqual({ kind: 'invalid', partId: 'book' })
    expect(resolveSetChoice(combined, [{ giftId: 'A', units: 5 }, { giftId: 'H', units: 1 }, { giftId: 'Z', units: 1 }])).toEqual({ kind: 'invalid', partId: null })
  })

  it('a single-element alternative takes all its units whatever was picked; 16.8.0 ticks still work', () => {
    expect(resolveSetChoice(combined, [{ giftId: 'A', units: 1 }, { giftId: 'H', units: 1 }])).toEqual({
      kind: 'valid',
      items: [{ giftId: 'A', units: 5 }, { giftId: 'D', units: 1 }, { giftId: 'E', units: 1 }, { giftId: 'H', units: 1 }],
    })
    expect(convertChosenElements(combined, ['A', 'F'])).toEqual([{ giftId: 'A', units: 5 }, { giftId: 'F', units: 1 }])
  })

  it('requests: alternatives with units 1–20, or a 16.8.0 list of elements; a claim sends picks or ticks', () => {
    const buildId = (index: number) => `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`
    const parsed = setStructureSchema.parse({ kind: 'set', parts: [{ label: null, pickMin: 1, pickMax: 1, giftIds: [buildId(1), buildId(2)] }] })
    expect(parsed.parts[0]!.alternatives).toEqual([{ units: 1, giftIds: [buildId(1)] }, { units: 1, giftIds: [buildId(2)] }])
    expect(setStructureSchema.safeParse({ kind: 'set', parts: [{ label: null, pickMin: 1, pickMax: 1, alternatives: [{ units: 21, giftIds: [buildId(1)] }] }] }).success).toBe(false)
    expect(setStructureSchema.safeParse({ kind: 'set', parts: [{ label: null, pickMin: 1, pickMax: 1 }] }).success).toBe(false)
    expect(setClaimSchema.safeParse({ sets: 1, picks: [{ giftId: buildId(1), units: 3 }] }).success).toBe(true)
  })
})

describe('16.9.0 combined gifts on the page', () => {
  const buildElement = (id: string, alternative: string, units: number, price: number, position: number) => ({
    id, price, part: { id: alternative === 'H' || alternative === 'F' ? 'book' : alternative === 'D' ? 'd' : 'pencils', label: null, position: alternative === 'H' || alternative === 'F' ? 2 : alternative === 'D' ? 1 : 0, pickMin: 1, pickMax: 1 },
    alternative: { id: alternative, position, units }, optionPosition: 0, createdAt: '2026-12-01', isWithdrawn: false, received: false,
    group: { id: 'g', name: 'Combinado', kind: 'set' },
  }) as unknown as Gift
  const elements = [buildElement('A', '5A', 5, 100, 0), buildElement('B', '3BC', 3, 300, 1), buildElement('C', '3BC', 3, 200, 1), buildElement('D', 'D', 1, 1000, 0), buildElement('H', 'H', 1, 50, 0), buildElement('F', 'F', 1, 80, 1)]

  it('groups alternatives inside parts and sums prices (cheapest to dearest way)', () => {
    const parts = buildSetParts(elements)
    expect(parts.map(part => part.alternatives.map(alternative => [alternative.id, alternative.elements.map(gift => gift.id)]))).toEqual([
      [['5A', ['A']], ['3BC', ['B', 'C']]], [['D', ['D']]], [['H', ['H']], ['F', ['F']]],
    ])
    expect(describeSetPriceSpan(parts)).toEqual({ min: 5 * 100 + 1000 + 50, max: 3 * 300 + 1000 + 80 })
    expect(describePicksTotal(elements, [{ giftId: 'B', units: 2 }, { giftId: 'C', units: 1 }, { giftId: 'D', units: 1 }], 2)).toBe((600 + 200 + 1000) * 2)
  })

  it('the owner\'s draft moves elements between alternatives and parts without leaving empty ones', () => {
    const draft = createDraft(buildSetParts(elements))
    const joined = moveDraftElement(draft, 'A', { kind: 'alternative', key: '3BC' })
    expect(joined[0]!.alternatives.map(alternative => alternative.giftIds)).toEqual([['B', 'C', 'A']])
    expect(joined[0]!.pickMax).toBe(1)
    const alone = moveDraftElement(draft, 'D', { kind: 'newPart' })
    expect(alone.length).toBe(3)
    expect(buildStructure(draft).parts[0]!.alternatives).toEqual([{ units: 5, giftIds: ['A'] }, { units: 3, giftIds: ['B', 'C'] }])
  })

  it('the giver\'s list keeps a combined gift together and says how far the purchase got', () => {
    const markMine = (gift: Gift, status: string) => ({ ...gift, reservation: { reservedByMe: true, status, quantity: 1 } }) as unknown as Gift
    const single = { id: 'X', group: null, createdAt: '2026-12-01' } as unknown as Gift
    const entries = groupReservedEntries([markMine(elements[3]!, 'purchased'), single, markMine(elements[0]!, 'reserved')])
    expect(entries.map(entry => entry.group?.kind ?? 'gift')).toEqual(['set', 'gift'])
    expect(entries[0]!.gifts.map(gift => gift.id)).toEqual(['A', 'D'])
    expect(summarizeSetProgress([markMine(elements[3]!, 'purchased'), markMine(elements[0]!, 'reserved')])).toEqual({ total: 2, bought: 1, delivered: 0 })
  })
})

describe('16.9.0 the admin\'s e-mails: 5 per person in 2 days counted in blocks of 6 hours', () => {
  const HOUR = 3_600_000
  const now = Date.UTC(2026, 11, 2, 14, 30)

  it('counts the current block and the 7 before it', () => {
    expect(findBlockStart(now)).toBe(Date.UTC(2026, 11, 2, 12))
    expect(computeWindowStart(now)).toBe(Date.UTC(2026, 11, 2, 12) - 42 * HOUR)
    expect(computeCountEnd(Date.UTC(2026, 11, 1, 1))).toBe(Date.UTC(2026, 11, 3, 0))
  })

  it('a member at the limit waits until their oldest message leaves the window; others are counted apart', () => {
    const sent = [1, 2, 3, 4, 5].map(hours => now - hours * HOUR)
    expect(describeMailAllowance(sent, now)).toEqual({ used: 5, left: 0, nextFreeAt: computeCountEnd(now - 5 * HOUR) })
    expect(describeMailAllowance(sent.slice(0, 3), now)).toEqual({ used: 3, left: ADMIN_MAIL_LIMIT - 3, nextFreeAt: null })
    expect(describeMailAllowance([now - 50 * HOUR], now).used).toBe(0)
  })

  it('checks recipients, subject and text', () => {
    const userIds = ['00000000-0000-4000-8000-000000000001']
    expect(adminMailSchema.safeParse({ userIds, subject: 'Hola', body: 'Texto' }).success).toBe(true)
    expect(adminMailSchema.safeParse({ userIds: [], subject: 'Hola', body: 'Texto' }).success).toBe(false)
    expect(adminMailSchema.safeParse({ userIds, subject: 'Ho\nla', body: 'Texto' }).success).toBe(false)
  })
})

describe('16.9.0 recommended fields', () => {
  it('a fourth mode, reminded once per gift when it stays empty (the photo is the main one)', () => {
    const modes = normalizeGiftFieldModes({ item: { ...DEFAULT_GIFT_FIELD_MODES.item, photo: 'recommended', variant: 'recommended' } })
    expect(modes.item.photo).toBe('recommended')
    const draft = { kind: 'item' as const, name: 'Libro', price: 1000, url: 'https://x.cl', store: null, notes: null, variant: null, categoryId: null, amountMin: null }
    expect(listMissingRecommendedFields(modes, 'item', describeGiftPresence(draft, false))).toEqual(['photo', 'variant'])
    expect(listMissingRecommendedFields(modes, 'item', describeGiftPresence(draft, true))).toEqual(['variant'])
    expect(listMissingGiftFields(modes, 'item', describeGiftPresence(draft, false))).toEqual([])
  })
})

describe('16.9.0 invitations', () => {
  it('the link\'s token comes back in a body, only as it was made', () => {
    expect(invitationAcceptSchema.safeParse({ token: 'a'.repeat(43) }).success).toBe(true)
    expect(invitationAcceptSchema.safeParse({ token: 'short' }).success).toBe(false)
    expect(invitationAcceptSchema.safeParse({ token: `${'a'.repeat(40)}<x>` }).success).toBe(false)
  })
})
