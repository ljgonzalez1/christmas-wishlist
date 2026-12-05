import { describe, expect, it } from 'vitest'
import { DEFAULT_GIFT_FIELD_MODES, type GiftFieldModes } from '../../shared/domain/gift-fields'
import { DEFAULT_GIFT_REQUEST_MODES, normalizeGiftRequestModes } from '../../shared/domain/gift-request-modes'
import { createDraftEntry, createDraftGroup, createRequestDraft, type RequestDraft } from '../../app/utils/gift-request/draft'
import { listLinearRoute, predictRoute, type StepRef } from '../../app/utils/gift-request/route'
import type { RequestRules } from '../../app/utils/gift-request/visibility'

/** 16.14.0: the request's screens, the hidden ones skipped, and the route foreseen from the current one. */
function buildRules(changes: Partial<GiftFieldModes['item']> = {}, extra: Partial<RequestRules> = {}): RequestRules {
  return {
    giftFieldModes: { ...structuredClone(DEFAULT_GIFT_FIELD_MODES), item: { ...DEFAULT_GIFT_FIELD_MODES.item, ...changes } },
    giftRequestModes: { ...DEFAULT_GIFT_REQUEST_MODES },
    quantityMode: 'available',
    amountLimits: { maximum: 100_000_000, moneyDefaultMax: 50_000, giftcardDefaultMax: 0 },
    ...extra,
  }
}

const ids = (steps: StepRef[]): string[] => steps.map(step => step.id)

describe('16.14.0 the route of a request', () => {
  it('a simple gift: what, the gift, where, details, review (five steps)', () => {
    const rules = buildRules()
    expect(ids(listLinearRoute(createRequestDraft(rules), rules, false))).toEqual(['kind', 'itemInfo', 'itemStore', 'itemDetails', 'finish'])
  })

  it('a step whose every question is hidden is skipped (no dot, Next jumps it)', () => {
    const rules = buildRules({ link: 'off', price: 'off' })
    expect(ids(listLinearRoute(createRequestDraft(rules), rules, false))).toEqual(['kind', 'itemInfo', 'itemDetails', 'finish'])
    const bare = buildRules({ name: 'off', photo: 'off', link: 'off', price: 'off' }, { quantityMode: 'off' })
    expect(ids(listLinearRoute(createRequestDraft(bare), bare, false))).toEqual(['kind', 'itemDetails', 'finish'])
  })

  it('money is one screen; a gift card two, its first hidden when name, company and link are', () => {
    const rules = buildRules()
    const money: RequestDraft = { ...createRequestDraft(rules), mode: 'money', entries: [createDraftEntry('money', rules)] }
    expect(ids(listLinearRoute(money, rules, false))).toEqual(['kind', 'moneyAmount', 'finish'])
    const card: RequestDraft = { ...createRequestDraft(rules), mode: 'card', entries: [createDraftEntry('giftcard', rules)] }
    expect(ids(listLinearRoute(card, rules, false))).toEqual(['kind', 'cardInfo', 'cardAmount', 'finish'])
    const hidden = { ...rules, giftFieldModes: { ...rules.giftFieldModes, giftcard: { ...rules.giftFieldModes.giftcard, name: 'off', store: 'off', link: 'off' } } } as RequestRules
    expect(ids(listLinearRoute(card, hidden, false))).toEqual(['kind', 'cardAmount', 'finish'])
  })

  it('a group of options: its group, then every option in turn; from a group\'s own button, only the option', () => {
    const rules = buildRules()
    const draft: RequestDraft = { ...createRequestDraft(rules), mode: 'options' }
    draft.entries = [createDraftEntry('item', rules), createDraftEntry('item', rules)]
    // 16.14.1: an option takes two screens (where to buy it, with its stars and folded details)
    expect(ids(listLinearRoute(draft, rules, false))).toEqual(['kind', 'optionsGroup', 'itemInfo', 'itemMore', 'itemInfo', 'itemMore', 'finish'])
    expect(ids(listLinearRoute({ ...draft, entries: draft.entries.slice(0, 1) }, rules, true))).toEqual(['itemInfo', 'itemMore', 'finish'])
  })

  it('a pack foresees going back to the editor a gift came from (its group, then the pack)', () => {
    const rules = buildRules()
    const draft: RequestDraft = { ...createRequestDraft(rules), mode: 'pack' }
    const group = createDraftGroup()
    const inGroup = createDraftEntry('giftcard', rules)
    group.entries.push(inGroup)
    draft.pack.groups.push(group)
    draft.pack.order.push(group.key)
    // 16.14.1: a gift card of a pack is one screen
    expect(ids(predictRoute(draft, rules, { id: 'cardWhole', entryKey: inGroup.key }, false))).toEqual(['group', 'pack', 'finish'])
    expect(ids(predictRoute(draft, rules, { id: 'pack' }, false))).toEqual(['finish'])
    expect(ids(predictRoute(draft, rules, { id: 'kind' }, false))).toEqual(['pack', 'finish'])
  })

  it('a stored mode the question does not offer falls back to its default', () => {
    expect(normalizeGiftRequestModes({ repetition: 'required', packName: 'optional', secondStore: 'off' })).toEqual({
      ...DEFAULT_GIFT_REQUEST_MODES, packName: 'optional', secondStore: 'off',
    })
    expect(normalizeGiftRequestModes(null)).toEqual(DEFAULT_GIFT_REQUEST_MODES)
  })
})
