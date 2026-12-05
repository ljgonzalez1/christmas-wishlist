import type { DraftEntry, RequestDraft } from './draft'
import { findEntryGroup } from './draft'
import { isCardInfoShown, isItemInfoShown, isItemStoreShown, type RequestRules } from './visibility'

/**
 * 16.14.0: the screens of the request and the way through them. The dots show the steps already walked (as walked,
 * going back included) and then the route the request foresees from the current one; adding a shop, an option or an
 * item changes what is foreseen. A hidden step is never part of either.
 */
export type StepId
  = | 'kind' | 'optionsGroup' | 'setPlace' | 'pack' | 'group'
    | 'itemInfo' | 'itemStore' | 'itemDetails' | 'itemMore' | 'moneyAmount' | 'cardInfo' | 'cardAmount' | 'cardWhole' | 'finish'

export interface StepRef {
  id: StepId
  /** The entry the step describes */
  entryKey?: string
  /** The pack group the step edits */
  groupKey?: string
}

export function isSameStep(left: StepRef | undefined, right: StepRef | undefined): boolean {
  return !!left && !!right && left.id === right.id && left.entryKey === right.entryKey && left.groupKey === right.groupKey
}

/**
 * 16.14.1: a request that describes several gifts, or one more for a group or a pack (a pack, its groups, a list of
 * options or of gift cards), takes slightly bigger screens and fewer of them: a gift card is one screen (company,
 * link and amount) and an item two (what it is; where to buy it with its stars and, folded, its details). A gift on
 * its own keeps its three screens.
 */
export function isCompactRequest(draft: RequestDraft): boolean {
  return draft.mode !== 'single' && draft.mode !== 'money' && draft.mode !== 'card'
}

/** The screens that describe one gift, the hidden ones left out (the last one is never hidden: stars or the range). */
export function listEntrySteps(draft: RequestDraft, rules: RequestRules, entry: DraftEntry): StepRef[] {
  const entryKey = entry.key
  const isCompact = isCompactRequest(draft)
  if (entry.values.kind === 'money') return [{ id: 'moneyAmount', entryKey }]
  if (entry.values.kind === 'giftcard') {
    if (isCompact) return [{ id: 'cardWhole', entryKey }]
    return [...(isCardInfoShown(draft, rules, entry) ? [{ id: 'cardInfo' as const, entryKey }] : []), { id: 'cardAmount', entryKey }]
  }
  const info = isItemInfoShown(draft, rules, entry) ? [{ id: 'itemInfo' as const, entryKey }] : []
  if (!isItemStoreShown(rules)) return [...info, { id: 'itemDetails', entryKey }]
  return [...info, ...(isCompact ? [{ id: 'itemMore' as const, entryKey }] : [{ id: 'itemStore' as const, entryKey }, { id: 'itemDetails' as const, entryKey }])]
}

/** The first screens before any gift is described (none when it was opened from a group or a pack). */
function listOpeningSteps(draft: RequestDraft, isPreset: boolean): StepRef[] {
  if (draft.mode === 'addToSet') return [{ id: 'setPlace' }]
  if (isPreset) return []
  return draft.mode === 'options' ? [{ id: 'kind' }, { id: 'optionsGroup' }] : [{ id: 'kind' }]
}

/** Every screen of a request without a pack editor, in order. */
export function listLinearRoute(draft: RequestDraft, rules: RequestRules, isPreset: boolean): StepRef[] {
  const entries = draft.mode === 'options' || draft.mode === 'cards' ? draft.entries : draft.entries.slice(0, 1)
  return [...listOpeningSteps(draft, isPreset), ...entries.flatMap(entry => listEntrySteps(draft, rules, entry)), { id: 'finish' }]
}

/** In a pack: after a gift's screens comes back the editor it was added from (its group, then the pack). */
function predictInPack(draft: RequestDraft, rules: RequestRules, current: StepRef): StepRef[] {
  const tail: StepRef[] = [{ id: 'pack' }, { id: 'finish' }]
  if (current.id === 'kind') return tail
  if (current.id === 'pack') return [{ id: 'finish' }]
  if (current.id === 'group') return tail
  if (current.id === 'finish') return []
  const entry = [...draft.pack.entries, ...draft.pack.groups.flatMap(group => group.entries)].find(candidate => candidate.key === current.entryKey)
  if (!entry) return tail
  const steps = listEntrySteps(draft, rules, entry)
  const after = steps.slice(steps.findIndex(step => isSameStep(step, current)) + 1)
  const group = findEntryGroup(draft, entry.key)
  return [...after, ...(group ? [{ id: 'group' as const, groupKey: group.key }] : []), ...tail]
}

/** What comes after the current screen if the person goes straight on. */
export function predictRoute(draft: RequestDraft, rules: RequestRules, current: StepRef, isPreset: boolean): StepRef[] {
  if (draft.mode === 'pack') return predictInPack(draft, rules, current)
  const route = listLinearRoute(draft, rules, isPreset)
  const index = route.findIndex(step => isSameStep(step, current))
  return index < 0 ? route : route.slice(index + 1)
}

/** The first screen of a request (after the opening ones). */
export function findFirstStep(draft: RequestDraft, rules: RequestRules, isPreset: boolean): StepRef {
  return listLinearRoute(draft, rules, isPreset)[0] ?? { id: 'finish' }
}
