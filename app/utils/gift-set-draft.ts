import type { SetStructureInput } from '#shared/validation/gift-sets'
import type { SetPart } from './gift-sets'

/**
 * The owner's draft of a combined gift while arranging it (16.9.0): parts in order, each with its alternatives (one
 * element, or several sharing the units) and how many alternatives a giver picks. Moving an element never leaves an
 * empty alternative or part behind, and a part never asks for more alternatives than it has. 16.10.3: alternatives
 * and the elements sharing one are reordered inside their part too, and elements (or whole parts) are taken out:
 * listed apart until saved, when they are deleted (only while nobody gives the set).
 */
export interface DraftAlternative {
  key: string
  units: number
  giftIds: string[]
}

export interface DraftPart {
  key: string
  label: string
  pickMin: number
  pickMax: number
  alternatives: DraftAlternative[]
}

/** Where an element goes: an alternative (shares its units), a new alternative of a part, or a new part of its own. */
export type DraftTarget = { kind: 'alternative', key: string } | { kind: 'newAlternative', partKey: string } | { kind: 'newPart' }

export function createDraft(parts: SetPart[]): DraftPart[] {
  return parts.map(part => ({
    key: part.id, label: part.label ?? '', pickMin: part.pickMin, pickMax: part.pickMax,
    alternatives: part.alternatives.map(alternative => ({ key: alternative.id, units: alternative.units, giftIds: alternative.elements.map(element => element.id) })),
  }))
}

function tidy(parts: DraftPart[]): DraftPart[] {
  return parts
    .map(part => ({ ...part, alternatives: part.alternatives.filter(alternative => alternative.giftIds.length > 0) }))
    .filter(part => part.alternatives.length > 0)
    .map(part => ({ ...part, pickMin: Math.min(part.pickMin, part.alternatives.length), pickMax: Math.min(part.pickMax, part.alternatives.length) }))
}

export function moveDraftElement(parts: DraftPart[], giftId: string, target: DraftTarget): DraftPart[] {
  const next = parts.map(part => ({ ...part, alternatives: part.alternatives.map(alternative => ({ ...alternative, giftIds: alternative.giftIds.filter(id => id !== giftId) })) }))
  if (target.kind === 'newPart') next.push({ key: `part-${giftId}`, label: '', pickMin: 1, pickMax: 1, alternatives: [{ key: `alt-${giftId}`, units: 1, giftIds: [giftId] }] })
  else if (target.kind === 'newAlternative') next.find(part => part.key === target.partKey)?.alternatives.push({ key: `alt-${giftId}-${Date.now()}`, units: 1, giftIds: [giftId] })
  else next.flatMap(part => part.alternatives).find(alternative => alternative.key === target.key)?.giftIds.push(giftId)
  return tidy(next)
}

/** "alt:<key>", "new:<partKey>" or "part" as a select's value. */
export function encodeDraftTarget(target: DraftTarget): string {
  if (target.kind === 'alternative') return `alt:${target.key}`
  return target.kind === 'newAlternative' ? `new:${target.partKey}` : 'part'
}

export function decodeDraftTarget(value: string): DraftTarget {
  if (value.startsWith('alt:')) return { kind: 'alternative', key: value.slice(4) }
  if (value.startsWith('new:')) return { kind: 'newAlternative', partKey: value.slice(4) }
  return { kind: 'newPart' }
}

function moveItem<TItem>(items: readonly TItem[], index: number, step: -1 | 1): TItem[] {
  const next = [...items]
  const [moved] = next.splice(index, 1)
  if (moved !== undefined) next.splice(Math.min(next.length, Math.max(0, index + step)), 0, moved)
  return next
}

export function moveDraftPart(parts: DraftPart[], index: number, step: -1 | 1): DraftPart[] {
  return moveItem(parts, index, step)
}

/** 16.10.3: one choice of a part up or down (the order whoever gives sees). */
export function moveDraftAlternative(parts: DraftPart[], partKey: string, index: number, step: -1 | 1): DraftPart[] {
  return parts.map(part => (part.key === partKey ? { ...part, alternatives: moveItem(part.alternatives, index, step) } : part))
}

/** 16.10.3: one of the elements sharing an alternative up or down. */
export function moveDraftGift(parts: DraftPart[], alternativeKey: string, index: number, step: -1 | 1): DraftPart[] {
  return parts.map(part => ({
    ...part,
    alternatives: part.alternatives.map(alternative => (alternative.key === alternativeKey ? { ...alternative, giftIds: moveItem(alternative.giftIds, index, step) } : alternative)),
  }))
}

/** 16.10.3: elements taken out of the draft (deleted when saved); the parts and choices left empty go with them. */
export function removeDraftGifts(parts: DraftPart[], giftIds: readonly string[]): DraftPart[] {
  return tidy(parts.map(part => ({
    ...part,
    alternatives: part.alternatives.map(alternative => ({ ...alternative, giftIds: alternative.giftIds.filter(id => !giftIds.includes(id)) })),
  })))
}

/** Every element of a part (to take the whole part out). */
export function listDraftPartGifts(part: DraftPart): string[] {
  return part.alternatives.flatMap(alternative => alternative.giftIds)
}

export function buildStructure(parts: DraftPart[], removedGiftIds: readonly string[] = []): SetStructureInput {
  return {
    kind: 'set',
    parts: parts.map(part => ({
      label: part.label.trim() || null, pickMin: part.pickMin, pickMax: part.pickMax,
      alternatives: part.alternatives.map(alternative => ({ units: alternative.units, giftIds: alternative.giftIds })),
    })),
    removedGiftIds: [...removedGiftIds],
  }
}
