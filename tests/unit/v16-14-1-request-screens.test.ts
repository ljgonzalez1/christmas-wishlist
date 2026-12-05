import { describe, expect, it } from 'vitest'
import { DEFAULT_GIFT_FIELD_MODES, type GiftFieldModes } from '../../shared/domain/gift-fields'
import { DEFAULT_GIFT_REQUEST_MODES } from '../../shared/domain/gift-request-modes'
import { collectStepErrors } from '../../app/utils/gift-request/checks'
import { createDraftEntry, createDraftGroup, createRequestDraft, type RequestDraft, type RequestMode } from '../../app/utils/gift-request/draft'
import { isCompactRequest, listEntrySteps, listLinearRoute, predictRoute, type StepRef } from '../../app/utils/gift-request/route'
import type { RequestRules } from '../../app/utils/gift-request/visibility'

/** 16.14.1: a request of several gifts takes slightly bigger screens and fewer of them; a gift on its own keeps its three. */
function buildRules(changes: Partial<GiftFieldModes['item']> = {}): RequestRules {
  return {
    giftFieldModes: { ...structuredClone(DEFAULT_GIFT_FIELD_MODES), item: { ...DEFAULT_GIFT_FIELD_MODES.item, ...changes } },
    giftRequestModes: { ...DEFAULT_GIFT_REQUEST_MODES },
    quantityMode: 'available',
    amountLimits: { maximum: 100_000_000, moneyDefaultMax: 50_000, giftcardDefaultMax: 0 },
  }
}

const ids = (steps: StepRef[]): string[] => steps.map(step => step.id)
const withMode = (rules: RequestRules, mode: RequestMode): RequestDraft => ({ ...createRequestDraft(rules), mode })

describe('16.14.1 fewer, slightly bigger screens for several gifts', () => {
  it('only requests of several gifts (or one more for a group or a pack) are compact', () => {
    const rules = buildRules()
    expect((['single', 'money', 'card'] as const).map(mode => isCompactRequest(withMode(rules, mode)))).toEqual([false, false, false])
    expect((['pack', 'options', 'cards', 'addToSet'] as const).map(mode => isCompactRequest(withMode(rules, mode)))).toEqual([true, true, true, true])
  })

  it('in a pack an item is two screens and a gift card one; money stays one', () => {
    const rules = buildRules()
    const draft = withMode(rules, 'pack')
    const [item, card, money] = [createDraftEntry('item', rules), createDraftEntry('giftcard', rules), createDraftEntry('money', rules)]
    expect(ids(listEntrySteps(draft, rules, item))).toEqual(['itemInfo', 'itemMore'])
    expect(ids(listEntrySteps(draft, rules, card))).toEqual(['cardWhole'])
    expect(ids(listEntrySteps(draft, rules, money))).toEqual(['moneyAmount'])
    // A gift on its own keeps "where" and "details" apart, and a lone gift card its two screens
    expect(ids(listEntrySteps(createRequestDraft(rules), rules, item))).toEqual(['itemInfo', 'itemStore', 'itemDetails'])
    expect(ids(listEntrySteps(withMode(rules, 'card'), rules, card))).toEqual(['cardInfo', 'cardAmount'])
  })

  it('a pack with an item, a gift card and a group of two items: 16 dots instead of 20', () => {
    const rules = buildRules()
    const draft = withMode(rules, 'pack')
    const item = createDraftEntry('item', rules)
    const card = createDraftEntry('giftcard', rules)
    const group = createDraftGroup()
    group.entries.push(createDraftEntry('item', rules), createDraftEntry('item', rules))
    draft.pack.entries.push(item, card)
    draft.pack.groups.push(group)
    draft.pack.order.push(item.key, card.key, group.key)
    const walked: StepRef[] = [
      { id: 'kind' }, { id: 'pack' },
      ...listEntrySteps(draft, rules, item), { id: 'pack' },
      ...listEntrySteps(draft, rules, card), { id: 'pack' },
      { id: 'group', groupKey: group.key },
      ...group.entries.flatMap(entry => [...listEntrySteps(draft, rules, entry), { id: 'group' as const, groupKey: group.key }]),
      { id: 'pack' },
    ]
    const route = [...walked, ...predictRoute(draft, rules, walked.at(-1)!, false)]
    expect(route).toHaveLength(16)
    expect(ids(route).filter(id => id === 'itemMore' || id === 'cardWhole')).toHaveLength(4)
  })

  it('with no shop or price asked, an item of a pack keeps its details screen (the stars are never skipped)', () => {
    const rules = buildRules({ link: 'off', price: 'off' })
    const draft = withMode(rules, 'options')
    draft.entries = [createDraftEntry('item', rules)]
    expect(ids(listLinearRoute(draft, rules, true))).toEqual(['itemInfo', 'itemDetails', 'finish'])
  })

  it('a bigger screen checks the fields of both screens it joins', () => {
    const rules = buildRules({ variant: 'required' })
    const draft = withMode(rules, 'pack')
    const item = createDraftEntry('item', rules)
    Object.assign(item.values, { name: 'Atril', url: 'https://tienda.invalid/atril', price: 20000 })
    expect(Object.keys(collectStepErrors(draft, 'itemMore', item, rules))).toEqual(['variant'])
    const card = createDraftEntry('giftcard', rules)
    const cardErrors = Object.keys(collectStepErrors(draft, 'cardWhole', card, rules))
    expect(cardErrors).toEqual(expect.arrayContaining(['store']))
  })
})
