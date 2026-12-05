import { SET_PARTS_MAX, SET_PICK_MAX, SET_UNITS_MAX, type SetStructureInput } from '#shared/validation/gift-sets'
import { createReceiveRule, type DraftEntry, type DraftGroup, type PackDraft, type ReceiveRule } from './draft'

/**
 * 16.14.0: a pack as the request describes it, made into a combined gift's parts (16.8–16.11: parts, alternatives
 * with units, optional parts), once every gift of it was created:
 * - all together: each of its own gifts is a part (always included, or optional); each group is a part of its own;
 * - choosing some: one part asking for that many of them, each once, or (repeating) one alternative sharing the units;
 * - a group all together: its gifts are one part asking for all of them (its optional ones, a second optional part),
 *   each with its units times the group's whole sets; choosing: like the pack. An optional group asks for 0 at least.
 * Money goes alone in its alternative, one unit; a repeated choice keeps it as an alternative of its own.
 */
export type PackPart = NonNullable<SetStructureInput['parts']>[number]
type Alternative = NonNullable<PackPart['alternatives']>[number]

/** Units of one gift in one pack: an item's own units, a gift card's cards, money once. */
export function readEntryUnits(entry: DraftEntry): number {
  if (entry.values.kind === 'money') return 1
  return entry.values.kind === 'giftcard' ? entry.cardUnits : entry.values.quantity
}

function buildAlternatives(entries: readonly DraftEntry[], ids: ReadonlyMap<string, string>, factor: number): Alternative[] {
  return entries.map(entry => ({ units: Math.min(SET_UNITS_MAX, readEntryUnits(entry) * factor), giftIds: [ids.get(entry.key)!] }))
}

/** A choice of `picks` among the gifts: each once, or (repeating) any mix of them adding up to `picks`. */
function buildChoicePart(label: string | null, entries: readonly DraftEntry[], rule: ReceiveRule, isOptional: boolean, ids: ReadonlyMap<string, string>): PackPart {
  // Choosing one, repeating changes nothing: each option on its own reads as a plain choice ("A or B")
  if (!rule.repeat || rule.picks === 1) {
    return { label, pickMin: isOptional ? 0 : rule.picks, pickMax: rule.picks, alternatives: buildAlternatives(entries, ids, 1) }
  }
  const money = entries.filter(entry => entry.values.kind === 'money')
  const others = entries.filter(entry => entry.values.kind !== 'money')
  const shared: Alternative[] = others.length ? [{ units: Math.min(SET_UNITS_MAX, rule.picks), giftIds: others.map(entry => ids.get(entry.key)!) }] : []
  return { label, pickMin: isOptional ? 0 : 1, pickMax: 1, alternatives: [...shared, ...buildAlternatives(money, ids, 1)] }
}

function buildGroupParts(group: DraftGroup, ids: ReadonlyMap<string, string>): PackPart[] {
  const label = group.label.trim() || null
  if (group.rule.mode === 'choose') return [buildChoicePart(label, group.entries, group.rule, group.isOptional, ids)]
  const included = group.entries.filter(entry => !entry.isOptional)
  const optional = group.entries.filter(entry => entry.isOptional)
  const parts: PackPart[] = []
  if (included.length) {
    parts.push({ label, pickMin: group.isOptional ? 0 : included.length, pickMax: included.length, alternatives: buildAlternatives(included, ids, group.rule.sets) })
  }
  if (optional.length) parts.push({ label, pickMin: 0, pickMax: optional.length, alternatives: buildAlternatives(optional, ids, group.rule.sets) })
  return parts
}

/** The pack's entries and groups in the order the person arranged them. */
export type PackItem = { entry: DraftEntry } | { group: DraftGroup }

export function listPackItems(pack: PackDraft): PackItem[] {
  return pack.order.flatMap((key): PackItem[] => {
    const entry = pack.entries.find(candidate => candidate.key === key)
    if (entry) return [{ entry }]
    const group = pack.groups.find(candidate => candidate.key === key)
    return group ? [{ group }] : []
  })
}

export function buildPackParts(pack: PackDraft, ids: ReadonlyMap<string, string>): PackPart[] {
  if (pack.rule.mode === 'choose') return [buildChoicePart(null, pack.entries, pack.rule, false, ids)]
  return listPackItems(pack).flatMap((item): PackPart[] => {
    if ('group' in item) return buildGroupParts(item.group, ids)
    return [{ label: null, pickMin: item.entry.isOptional ? 0 : 1, pickMax: 1, alternatives: buildAlternatives([item.entry], ids, 1) }]
  })
}

export type PackProblem = 'empty' | 'unfinished' | 'allOptional' | 'tooManyPicks' | 'tooManyUnits' | 'tooManyParts' | 'groupsInChoice'

function checkRule(rule: ReceiveRule, count: number): PackProblem | null {
  if (rule.mode === 'choose' && !rule.repeat && rule.picks > count) return 'tooManyPicks'
  if (rule.picks > SET_PICK_MAX) return 'tooManyPicks'
  return null
}

/** What keeps a group from being finished (null: it is fine). */
export function findGroupProblem(group: DraftGroup): PackProblem | null {
  if (!group.entries.length) return 'empty'
  if (group.entries.some(entry => !entry.isDone)) return 'unfinished'
  if (group.entries.length > SET_PICK_MAX) return 'tooManyPicks'
  const units = group.rule.mode === 'all' ? group.rule.sets : 1
  if (group.entries.some(entry => readEntryUnits(entry) * units > SET_UNITS_MAX)) return 'tooManyUnits'
  return checkRule(group.rule, group.entries.length)
}

/** What keeps the pack from being finished (null: it can be requested). */
export function findPackProblem(pack: PackDraft): PackProblem | null {
  const count = pack.entries.length + pack.groups.length
  if (!count) return 'empty'
  if (pack.rule.mode === 'choose' && pack.groups.length) return 'groupsInChoice'
  if (pack.entries.some(entry => !entry.isDone)) return 'unfinished'
  const groupProblem = pack.groups.map(findGroupProblem).find(problem => problem !== null)
  if (groupProblem) return groupProblem
  if (pack.entries.some(entry => readEntryUnits(entry) > SET_UNITS_MAX)) return 'tooManyUnits'
  const ruleProblem = checkRule(pack.rule, pack.entries.length)
  if (ruleProblem) return ruleProblem
  const isAllOptional = pack.rule.mode === 'all' && pack.entries.every(entry => entry.isOptional) && pack.groups.every(group => group.isOptional)
  if (isAllOptional) return 'allOptional'
  const parts = buildPackParts(pack, new Map(listPackGifts(pack).map(entry => [entry.key, entry.key])))
  return parts.length > SET_PARTS_MAX ? 'tooManyParts' : null
}

/** Every gift of the pack, in the order they are created (an ordinary gift first when there is one). */
export function listPackGifts(pack: PackDraft): DraftEntry[] {
  const all = listPackItems(pack).flatMap(item => ('group' in item ? item.group.entries : [item.entry]))
  return [...all.filter(entry => entry.values.kind === 'item'), ...all.filter(entry => entry.values.kind !== 'item')]
}

/** A pack's name when the person left it empty: what it includes (shortened). */
export function describePackName(pack: PackDraft, describe: (entry: DraftEntry) => string): string {
  const names = listPackGifts(pack).map(describe).filter(Boolean)
  const joined = names.join(' + ')
  return joined.length > 120 ? `${joined.slice(0, 117)}…` : joined
}

/**
 * The pack that stands for "one among several" (several gift cards: 1) or options asked without repetition (as many
 * as asked): each gift is its own alternative, so no gift can be chosen twice.
 */
export function buildChoicePack(entries: DraftEntry[], picks: number): PackDraft {
  const rule: ReceiveRule = { ...createReceiveRule(), mode: 'choose', picks, repeat: false }
  return { name: '', rule, partialOk: true, entries, groups: [], order: entries.map(entry => entry.key) }
}
