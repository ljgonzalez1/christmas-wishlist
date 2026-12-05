import { describe, expect, it } from 'vitest'
import { DEFAULT_GIFT_FIELD_MODES } from '../../shared/domain/gift-fields'
import { DEFAULT_GIFT_REQUEST_MODES } from '../../shared/domain/gift-request-modes'
import { setStructureSchema } from '../../shared/validation/gift-sets'
import { createDraftEntry, createDraftGroup, createRequestDraft, type DraftEntry, type PackDraft } from '../../app/utils/gift-request/draft'
import { buildChoicePack, buildPackParts, findPackProblem, listPackGifts } from '../../app/utils/gift-request/pack-structure'
import { buildEntryRequest } from '../../app/utils/gift-request/requests'
import { collectStepErrors } from '../../app/utils/gift-request/checks'
import type { RequestRules } from '../../app/utils/gift-request/visibility'

/** 16.14.0: a pack as the request describes it, made into a combined gift's parts; what each gift sends. */
const rules: RequestRules = {
  giftFieldModes: structuredClone(DEFAULT_GIFT_FIELD_MODES),
  giftRequestModes: { ...DEFAULT_GIFT_REQUEST_MODES },
  quantityMode: 'available',
  amountLimits: { maximum: 100_000_000, moneyDefaultMax: 50_000, giftcardDefaultMax: 0 },
}

function buildEntry(kind: DraftEntry['values']['kind'], name: string, changes: Partial<DraftEntry> = {}): DraftEntry {
  const entry = createDraftEntry(kind, rules)
  return { ...entry, ...changes, values: { ...entry.values, ...changes.values, name }, isDone: true }
}

function buildPack(entries: DraftEntry[], changes: Partial<PackDraft> = {}): PackDraft {
  return { ...createRequestDraft(rules).pack, entries, order: entries.map(entry => entry.key), ...changes }
}

const identity = (pack: PackDraft) => new Map(listPackGifts(pack).map(entry => [entry.key, entry.values.name]))

describe('16.14.0 a pack becomes a combined gift', () => {
  it('all together: each gift a part (its units), an optional one asks for 0; a group of 3, choose 2 each once', () => {
    const bag = buildEntry('item', 'Bolso', { values: { ...createDraftEntry('item', rules).values, name: 'Bolso', quantity: 2 } })
    const money = buildEntry('money', 'Dinero', { isOptional: true })
    const group = { ...createDraftGroup(), label: 'Pinceles', rule: { mode: 'choose' as const, sets: 1, picks: 2, repeat: false } }
    group.entries = [buildEntry('item', 'A'), buildEntry('item', 'B'), buildEntry('giftcard', 'C')]
    const pack = buildPack([bag, money], { groups: [group], order: [bag.key, money.key, group.key] })
    const parts = buildPackParts(pack, identity(pack))
    expect(parts).toEqual([
      { label: null, pickMin: 1, pickMax: 1, alternatives: [{ units: 2, giftIds: ['Bolso'] }] },
      { label: null, pickMin: 0, pickMax: 1, alternatives: [{ units: 1, giftIds: ['Dinero'] }] },
      { label: 'Pinceles', pickMin: 2, pickMax: 2, alternatives: [{ units: 1, giftIds: ['A'] }, { units: 1, giftIds: ['B'] }, { units: 1, giftIds: ['C'] }] },
    ])
    expect(setStructureSchema.safeParse({ kind: 'set', parts: parts.map(part => ({ ...part, alternatives: part.alternatives!.map(alternative => ({ ...alternative, giftIds: alternative.giftIds.map((_, index) => `00000000-0000-4000-8000-00000000000${index}`) })) })) }).success).toBe(true)
    expect(findPackProblem(pack)).toBeNull()
  })

  it('a group all together × 2: its units doubled, its optional gifts a second optional part', () => {
    const group = { ...createDraftGroup(), label: '', rule: { mode: 'all' as const, sets: 2, picks: 1, repeat: true } }
    group.entries = [buildEntry('item', 'Lápiz'), buildEntry('item', 'Goma', { isOptional: true })]
    const pack = buildPack([], { groups: [group], order: [group.key] })
    expect(buildPackParts(pack, identity(pack))).toEqual([
      { label: null, pickMin: 1, pickMax: 1, alternatives: [{ units: 2, giftIds: ['Lápiz'] }] },
      { label: null, pickMin: 0, pickMax: 1, alternatives: [{ units: 2, giftIds: ['Goma'] }] },
    ])
  })

  it('choosing with repetition shares the units; money keeps an alternative of its own', () => {
    const entries = [buildEntry('item', 'Rojo'), buildEntry('item', 'Azul'), buildEntry('money', 'Dinero')]
    const pack = buildPack(entries, { rule: { mode: 'choose', sets: 1, picks: 3, repeat: true } })
    expect(buildPackParts(pack, identity(pack))).toEqual([
      { label: null, pickMin: 1, pickMax: 1, alternatives: [{ units: 3, giftIds: ['Rojo', 'Azul'] }, { units: 1, giftIds: ['Dinero'] }] },
    ])
  })

  it('options without repetition (and several gift cards): each gift its own alternative, chosen once', () => {
    const options = [buildEntry('item', 'Verde'), buildEntry('item', 'Rojo'), buildEntry('item', 'Azul')]
    const pack = buildChoicePack(options, 2)
    expect(buildPackParts(pack, identity(pack))).toEqual([{
      label: null, pickMin: 2, pickMax: 2,
      alternatives: [{ units: 1, giftIds: ['Verde'] }, { units: 1, giftIds: ['Rojo'] }, { units: 1, giftIds: ['Azul'] }],
    }])
    expect(buildPackParts(buildChoicePack(options.slice(0, 2), 1), identity(pack))[0]).toMatchObject({ pickMin: 1, pickMax: 1 })
  })

  it('what keeps a pack from being finished', () => {
    expect(findPackProblem(buildPack([]))).toBe('empty')
    expect(findPackProblem(buildPack([{ ...buildEntry('item', 'A'), isDone: false }]))).toBe('unfinished')
    expect(findPackProblem(buildPack([buildEntry('item', 'A', { isOptional: true })]))).toBe('allOptional')
    expect(findPackProblem(buildPack([buildEntry('item', 'A')], { rule: { mode: 'choose', sets: 1, picks: 2, repeat: false } }))).toBe('tooManyPicks')
    const group = { ...createDraftGroup(), entries: [buildEntry('item', 'B')] }
    expect(findPackProblem(buildPack([buildEntry('item', 'A')], { groups: [group], rule: { mode: 'choose', sets: 1, picks: 1, repeat: true } }))).toBe('groupsInChoice')
  })

  it('an ordinary gift starts the pack (money and gift cards follow)', () => {
    const pack = buildPack([buildEntry('money', 'Dinero'), buildEntry('item', 'Bolso')])
    expect(listPackGifts(pack).map(entry => entry.values.name)).toEqual(['Bolso', 'Dinero'])
  })
})

describe('16.14.0 what each gift sends', () => {
  it('"Sorpréndeme": from 0 up to the starting maximum (or the highest amount)', () => {
    const money = { ...buildEntry('money', ''), amountChoice: 'surprise' as const }
    expect(buildEntryRequest(money, rules, { kind: 'alone' })).toMatchObject({ kind: 'money', amountMin: 0, amountMax: 50_000 })
    const card = { ...buildEntry('giftcard', ''), amountChoice: 'surprise' as const }
    expect(buildEntryRequest(card, rules, { kind: 'alone' })).toMatchObject({ kind: 'giftcard', amountMin: 0, amountMax: 100_000_000 })
  })

  it('a pack gift never sends units of its own; a second shop only when it was added', () => {
    const entry = buildEntry('item', 'Bolso', { values: { ...createDraftEntry('item', rules).values, name: 'Bolso', quantity: 3, altStore: 'Otra' } })
    const request = buildEntryRequest(entry, rules, { kind: 'group', groupId: '00000000-0000-4000-8000-000000000001' })
    expect(request).not.toHaveProperty('quantity')
    expect(request).toMatchObject({ groupId: '00000000-0000-4000-8000-000000000001', altStore: null })
    expect(buildEntryRequest({ ...entry, hasSecondStore: true }, rules, { kind: 'alone' })).toMatchObject({ quantity: 3, altStore: 'Otra' })
    expect(buildEntryRequest(entry, rules, { kind: 'newGroup', name: 'Pack', groupKind: 'set' })).toMatchObject({ newGroupName: 'Pack', newGroupKind: 'set' })
  })

  it('each screen only reports its own fields (the price is the store screen\'s)', () => {
    const draft = createRequestDraft(rules)
    const entry = buildEntry('item', 'Bolso')
    expect(Object.keys(collectStepErrors(draft, 'itemInfo', entry, rules))).toEqual([])
    expect(Object.keys(collectStepErrors(draft, 'itemStore', entry, rules)).sort()).toEqual(['price', 'url'])
    const named = { ...entry, values: { ...entry.values, name: '' } }
    expect(Object.keys(collectStepErrors(draft, 'itemInfo', named, rules))).toEqual(['name'])
  })
})
