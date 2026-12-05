import type { GiftGroupSummary } from '#shared/contracts/gift'
import type { PublicSettings } from '#shared/contracts/settings'
import type { GiftKind } from '#shared/constants/statuses'
import { createEmptyGiftForm, type GiftFormValues } from '~/utils/gift-form-values'
import type { PhotoSlot } from '~/utils/gift-photo-plan'

/**
 * 16.14.0: what the step-by-step request ("Pedir un regalo") is putting together before anything is saved. One gift
 * (an item, money or a gift card), a group of options, a pack (a combined gift: items, money and gift cards, directly
 * and in groups) or one gift card among several. Each gift being described is an entry; the existing form's values
 * (GiftFormValues) are reused for its fields, so a request sends exactly what the form always sent.
 */
export type RequestMode = 'single' | 'options' | 'pack' | 'money' | 'card' | 'cards' | 'addToSet'

/** "Sorpréndeme" (the giver chooses, up to the starting maximum) or a range */
export type AmountChoice = 'surprise' | 'range'

export interface DraftEntry {
  key: string
  values: GiftFormValues
  photos: PhotoSlot[]
  amountChoice: AmountChoice
  /** In a pack (or one of its groups) that goes all together: the giver may leave it out */
  isOptional: boolean
  /** The second shop is being filled in */
  hasSecondStore: boolean
  /** Cards of one gift card inside a pack (its units there) */
  cardUnits: number
  /** Its last step was reached once (a pack lists it as done) */
  isDone: boolean
}

/** How a pack or a group of a pack is received: all together (whole sets) or some of its options. */
export interface ReceiveRule {
  mode: 'all' | 'choose'
  sets: number
  picks: number
  /** The same option may be received several times */
  repeat: boolean
}

export interface DraftGroup {
  key: string
  label: string
  isOptional: boolean
  rule: ReceiveRule
  entries: DraftEntry[]
}

export interface PackDraft {
  name: string
  rule: ReceiveRule
  /** Several whole packs: whoever gives may give some of them */
  partialOk: boolean
  entries: DraftEntry[]
  groups: DraftGroup[]
  /** The order of the pack's entries and groups (their keys) */
  order: string[]
}

export interface OptionsDraft {
  choice: 'new' | 'existing'
  name: string
  groupId: string | null
  total: number
  repeat: boolean
  partialOk: boolean
}

/** Adding to one of the owner's packs from that pack: where the new element goes. */
export interface SetPlaceDraft {
  group: GiftGroupSummary
  /** null: a part of its own; 'optional': an optional part of its own; else one more choice of that part */
  partId: string | null
}

export interface RequestDraft {
  mode: RequestMode
  /** The gifts of a single request, a group of options or several gift cards (in order) */
  entries: DraftEntry[]
  options: OptionsDraft
  pack: PackDraft
  setPlace: SetPlaceDraft | null
  acknowledged: boolean
}

type DraftRules = Pick<PublicSettings, 'giftFieldModes' | 'quantityMode' | 'amountLimits'>

let entrySequence = 0

/** A key unique in this page (entries and groups are told apart by it, never by their place). */
export function createDraftKey(prefix: string): string {
  entrySequence += 1
  return `${prefix}-${Date.now().toString(36)}-${entrySequence}`
}

export function createDraftEntry(kind: GiftKind, rules: DraftRules, photos: PhotoSlot[] = []): DraftEntry {
  const values = createEmptyGiftForm(kind, rules)
  return {
    key: createDraftKey('entry'), values, photos, amountChoice: 'range', isOptional: false, hasSecondStore: false, cardUnits: 1, isDone: false,
  }
}

export function createReceiveRule(): ReceiveRule {
  // Repeating is allowed unless the person says no (as groups of options always allowed it)
  return { mode: 'all', sets: 1, picks: 1, repeat: true }
}

export function createDraftGroup(): DraftGroup {
  return { key: createDraftKey('group'), label: '', isOptional: false, rule: createReceiveRule(), entries: [] }
}

export function createRequestDraft(rules: DraftRules, photos: PhotoSlot[] = []): RequestDraft {
  return {
    mode: 'single',
    entries: [createDraftEntry('item', rules, photos)],
    options: { choice: 'new', name: '', groupId: null, total: 1, repeat: true, partialOk: true },
    pack: { name: '', rule: createReceiveRule(), partialOk: true, entries: [], groups: [], order: [] },
    setPlace: null,
    acknowledged: false,
  }
}

/** Which kind of gift each mode asks for first. */
export function readModeKind(mode: RequestMode): GiftKind {
  if (mode === 'money') return 'money'
  return mode === 'card' || mode === 'cards' ? 'giftcard' : 'item'
}

/** Every entry, wherever it is (a single request, a list, the pack and its groups). */
export function listAllEntries(draft: RequestDraft): DraftEntry[] {
  if (draft.mode !== 'pack') return draft.entries
  return [...draft.pack.entries, ...draft.pack.groups.flatMap(group => group.entries)]
}

export function findEntry(draft: RequestDraft, key: string | undefined): DraftEntry | null {
  return listAllEntries(draft).find(entry => entry.key === key) ?? null
}

/** The pack group an entry belongs to (null: the pack itself, or not in a pack). */
export function findEntryGroup(draft: RequestDraft, key: string | undefined): DraftGroup | null {
  if (draft.mode !== 'pack') return null
  return draft.pack.groups.find(group => group.entries.some(entry => entry.key === key)) ?? null
}

export function findGroup(draft: RequestDraft, key: string | undefined): DraftGroup | null {
  return draft.pack.groups.find(group => group.key === key) ?? null
}

/** Money already in this container (the pack itself, or one of its groups): only one per container. */
export function hasMoney(entries: readonly DraftEntry[], exceptKey?: string): boolean {
  return entries.some(entry => entry.values.kind === 'money' && entry.key !== exceptKey)
}
