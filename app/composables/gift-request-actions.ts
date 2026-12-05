import type { GiftKind } from '#shared/constants/statuses'
import { createDraftEntry, createDraftGroup, findEntryGroup, findGroup, hasMoney, readModeKind, type DraftEntry } from '~/utils/gift-request/draft'
import { listEntrySteps } from '~/utils/gift-request/route'
import type { GiftRequestState } from './gift-request'
import { useSiteSettings } from './site-settings'

/**
 * 16.14.0: what the person does with the gifts of the request: add another option or gift card to a list, add gifts
 * (items, gift cards, at most one money per container) and groups to a pack, open one again, take one out, move it,
 * and finish a gift or a group (back to the editor it came from).
 */
export function useGiftRequestActions(state: GiftRequestState) {
  const settings = useSiteSettings()
  const { draft } = state

  function openEntry(entry: DraftEntry): void {
    const first = listEntrySteps(draft, settings.value, entry)[0]
    if (first) state.goTo(first)
  }

  /** One more option of the group, or one more gift card to choose from: its screens follow. */
  function addListEntry(): void {
    if (!state.tryContinue()) return
    const current = state.currentEntry.value
    if (current) current.isDone = true
    const entry = createDraftEntry(readModeKind(draft.mode), settings.value)
    draft.entries.push(entry)
    openEntry(entry)
  }

  /** "Terminar listado": the list goes to the final review. */
  function finishList(): void {
    if (!state.tryContinue()) return
    const current = state.currentEntry.value
    if (current) current.isDone = true
    state.goTo({ id: 'finish' })
  }

  function canAddMoney(groupKey?: string): boolean {
    const group = findGroup(draft, groupKey)
    return !hasMoney(group ? group.entries : draft.pack.entries)
  }

  /** A gift directly in the pack or in one of its groups; its screens follow, then back to that editor. */
  function addPackEntry(kind: GiftKind, groupKey?: string): void {
    if (kind === 'money' && !canAddMoney(groupKey)) return
    const entry = createDraftEntry(kind, settings.value)
    const group = findGroup(draft, groupKey)
    if (group) group.entries.push(entry)
    else {
      draft.pack.entries.push(entry)
      draft.pack.order.push(entry.key)
    }
    openEntry(entry)
  }

  function addPackGroup(): void {
    const group = createDraftGroup()
    draft.pack.groups.push(group)
    draft.pack.order.push(group.key)
    state.goTo({ id: 'group', groupKey: group.key })
  }

  /** "Listo" on a gift of the pack: back to its group or to the pack. */
  function finishPackEntry(): void {
    if (!state.tryContinue()) return
    const entry = state.currentEntry.value
    if (!entry) return
    entry.isDone = true
    const group = findEntryGroup(draft, entry.key)
    state.goTo(group ? { id: 'group', groupKey: group.key } : { id: 'pack' })
  }

  function finishGroup(): void {
    if (!state.tryContinue()) return
    state.goTo({ id: 'pack' })
  }

  function removePackEntry(key: string): void {
    for (const group of draft.pack.groups) group.entries = group.entries.filter(entry => entry.key !== key)
    draft.pack.entries = draft.pack.entries.filter(entry => entry.key !== key)
    draft.pack.order = draft.pack.order.filter(item => item !== key)
  }

  function removePackGroup(key: string): void {
    draft.pack.groups = draft.pack.groups.filter(group => group.key !== key)
    draft.pack.order = draft.pack.order.filter(item => item !== key)
  }

  /** Moves an entry or group of the pack one place up (-1) or down (+1), or an entry inside its group. */
  function movePackItem(key: string, step: -1 | 1, groupKey?: string): void {
    const group = findGroup(draft, groupKey)
    const list = group ? group.entries.map(entry => entry.key) : draft.pack.order
    const index = list.indexOf(key)
    const target = index + step
    if (index < 0 || target < 0 || target >= list.length) return
    const next = [...list]
    next.splice(index, 1)
    next.splice(target, 0, key)
    if (group) group.entries = next.map(item => group.entries.find(entry => entry.key === item)!)
    else draft.pack.order = next
  }

  return {
    openEntry, addListEntry, finishList, canAddMoney, addPackEntry, addPackGroup, finishPackEntry, finishGroup, removePackEntry, removePackGroup, movePackItem,
    editGroup: (key: string) => state.goTo({ id: 'group', groupKey: key }),
  }
}

export type GiftRequestActions = ReturnType<typeof useGiftRequestActions>
