import { randomUUID } from 'node:crypto'
import { resolveSavedQuantity, type QuantityMode } from '#shared/domain/gift-units'
import type { SetStructure } from '#shared/validation/gift-sets'
import { createDeferredMessage } from '#shared/i18n/deferred-messages'
import { getDatabase, type QueryRunner } from '#server/core/database/connection'
import { BadRequestError, ConflictError, NotFoundError, ValidationError } from '#server/core/errors/app-errors'
import { assertNamesNotReserved } from '../accounts/reserved-names'
import type { AuditActor } from '../audit/audit-actions'
import { recordAudit } from '../audit/audit-service'
import { deleteGift, findGiftForUpdate } from '../gifts/gift-repository'
import { removeImage } from '../images/image-service'
import { getSiteSettings } from '../settings/site-settings-service'
import { findGroupForUpdate, updateGroupUnits, type GiftGroupRecord } from './gift-group-repository'
import {
  insertAlternative, insertPart, listGroupAlternatives, listGroupParts, listSetElements, placeElements, updateAlternativePosition, updateGroupKind,
  updatePartLook,
} from './gift-part-repository'

/**
 * How a combined gift is made (sets: 16.8.0; alternatives: 16.9.0), only by its owner: its parts in order, each with
 * its alternatives (one element, or several sharing the units: "3 among B and C") and how many alternatives are given
 * (one alternative: always included; several: a choice), the parts' names. A group of options becomes a set (or a set
 * a group of options) the same way. While somebody gives the set only names and order may change: the composition
 * stays as they chose it (the database refuses it too). 16.10.3: while nobody gives it, elements (and so whole parts or
 * choices) may be taken out: they are deleted with their photos; taking out every element deletes the combined gift.
 */
type PartInput = SetStructure['parts'][number]
type AlternativeInput = PartInput['alternatives'][number]

function describeAlternative(alternative: AlternativeInput): string {
  return `${alternative.units}×${[...alternative.giftIds].sort().join(',')}`
}

function describeComposition(parts: PartInput[]): string {
  return parts.map(part => `${part.pickMin}-${part.pickMax}:${part.alternatives.map(describeAlternative).sort().join('+')}`).sort().join('|')
}

/**
 * 16.14.0: the money of a pack goes alone in its alternative, one unit of it, and once per part at most (its top level
 * and each of its groups hold one money at most: each is a part, or several parts of its own).
 */
function assertMoneyPlaced(parts: PartInput[], moneyIds: ReadonlySet<string>): void {
  parts.forEach((part, index) => {
    const moneyAlternatives = part.alternatives.filter(alternative => alternative.giftIds.some(id => moneyIds.has(id)))
    const isMisplaced = moneyAlternatives.some(alternative => alternative.giftIds.length > 1 || alternative.units !== 1)
    if (isMisplaced || moneyAlternatives.length > 1) {
      throw new ValidationError({ [`parts.${index}`]: createDeferredMessage('validation.packMoneyOnce') })
    }
  })
}

/**
 * Every element exactly once, no empty part or alternative, each choice asking for 1…its number of alternatives
 * (16.11.1: an optional part from 0), and at least one part that always goes.
 */
function assertPartsValid(parts: PartInput[], elementIds: string[]): void {
  const given = parts.flatMap(part => part.alternatives.flatMap(alternative => alternative.giftIds))
  const isPartition = given.length === elementIds.length && new Set(given).size === given.length && given.every(id => elementIds.includes(id))
  if (!isPartition || parts.some(part => part.alternatives.length === 0)) throw new BadRequestError('errors.optionsNotOfGroup')
  if (parts.length && parts.every(part => part.pickMin === 0)) throw new ValidationError({ parts: createDeferredMessage('validation.setNeedsRequired') })
  parts.forEach((part, index) => {
    if (part.pickMin > part.pickMax || part.pickMax > part.alternatives.length) {
      throw new ValidationError({ [`parts.${index}.pickMax`]: createDeferredMessage('validation.setPicks', { count: part.alternatives.length }) })
    }
  })
}

async function convertToOptions(runner: QueryRunner, group: GiftGroupRecord): Promise<void> {
  if (group.kind === 'options') return
  const elements = await listSetElements(runner, group.id)
  // 16.14.0: a pack holding money or gift cards stays a pack (a group of options holds ordinary gifts only)
  if (elements.some(element => element.kind !== 'item')) throw new ConflictError('errors.packKeepsKind')
  await updateGroupKind(runner, group.id, 'options')
  await placeElements(runner, group.id, null, elements.map(element => element.id))
}

/** The set rebuilt from scratch: new parts and alternatives in the order given (the old ones vanish once empty). */
async function rebuildSet(runner: QueryRunner, group: GiftGroupRecord, parts: PartInput[]): Promise<void> {
  if (group.kind !== 'set') await updateGroupKind(runner, group.id, 'set')
  for (const [position, part] of parts.entries()) {
    const partId = randomUUID()
    await insertPart(runner, { id: partId, groupId: group.id, position, label: part.label ?? null, pickMin: part.pickMin, pickMax: part.pickMax })
    for (const [place, alternative] of part.alternatives.entries()) {
      const alternativeId = randomUUID()
      await insertAlternative(runner, { id: alternativeId, partId, position: place, units: alternative.units })
      await placeElements(runner, group.id, { partId, alternativeId }, alternative.giftIds)
    }
  }
}

/** A set somebody gives: same composition, only the parts' names and the order of parts, alternatives and elements. */
async function restyleGivenSet(runner: QueryRunner, groupId: string, parts: PartInput[]): Promise<void> {
  const [currentParts, alternatives, elements] = await Promise.all([listGroupParts(runner, groupId), listGroupAlternatives(runner, groupId), listSetElements(runner, groupId)])
  const current = currentParts.map(part => ({
    ...part,
    alternatives: alternatives.filter(alternative => alternative.partId === part.id)
      .map(alternative => ({ id: alternative.id, units: alternative.units, giftIds: elements.filter(element => element.alternativeId === alternative.id).map(element => element.id) })),
  }))
  if (describeComposition(current) !== describeComposition(parts)) throw new ConflictError('errors.setGiven')
  for (const [position, part] of parts.entries()) {
    const signature = part.alternatives.map(describeAlternative).sort().join('+')
    const existing = current.find(candidate => candidate.pickMin === part.pickMin && candidate.pickMax === part.pickMax
      && candidate.alternatives.map(describeAlternative).sort().join('+') === signature)!
    current.splice(current.indexOf(existing), 1)
    await updatePartLook(runner, existing.id, part.label ?? null, position)
    for (const [place, alternative] of part.alternatives.entries()) {
      const target = existing.alternatives.find(candidate => describeAlternative(candidate) === describeAlternative(alternative))!
      await updateAlternativePosition(runner, target.id, place)
      await placeElements(runner, groupId, { partId: existing.id, alternativeId: target.id }, alternative.giftIds)
    }
  }
}

/** Elements taken out of a set nobody gives (16.10.3): deleted; returns their photos, removed after the commit. */
async function deleteRemovedElements(runner: QueryRunner, removedIds: readonly string[], elementIds: readonly string[]): Promise<string[]> {
  if (removedIds.some(id => !elementIds.includes(id))) throw new BadRequestError('errors.optionsNotOfGroup')
  const photoIds: string[] = []
  for (const giftId of removedIds) {
    const gift = await findGiftForUpdate(runner, giftId)
    if (!gift) continue
    photoIds.push(...[gift.photoId, ...gift.morePhotoIds].filter((id): id is string => id !== null))
    await deleteGift(runner, giftId)
  }
  return photoIds
}

interface StructureOutcome {
  /** Photos of the elements taken out */
  photoIds: string[]
  /** Every element was taken out: the combined gift is gone */
  isGone: boolean
}

/**
 * 16.14.0: a new pack's whole sets, sent with its parts (its first element may be money or a gift card, whose own units
 * are always 1). Never under what givers took; with the multiplier off the count stays.
 */
async function saveSetUnits(runner: QueryRunner, group: GiftGroupRecord, input: SetStructure, quantityMode: QuantityMode): Promise<void> {
  if (input.quantity === undefined && input.partialOk === undefined) return
  const quantity = resolveSavedQuantity(input.quantity, group.quantity, quantityMode)
  if (quantity < group.reservedTotal) throw new ValidationError({ quantity: createDeferredMessage('errors.unitsKept') })
  await updateGroupUnits(runner, group.id, quantity, input.partialOk ?? group.partialOk)
}

export async function saveOwnSetStructure(ownerId: string, groupId: string, input: SetStructure, actor: AuditActor): Promise<void> {
  await assertNamesNotReserved(Object.fromEntries(input.parts.map((part, index) => [`part${index}`, part.label])))
  const { quantityMode } = await getSiteSettings()
  const removed = [...new Set(input.removedGiftIds)]
  const outcome = await getDatabase().begin(async (transaction): Promise<StructureOutcome> => {
    const group = await findGroupForUpdate(transaction, groupId, null)
    if (!group || group.ownerId !== ownerId) throw new NotFoundError('errors.groupNotFound')
    const isGiven = group.reservedTotal > 0
    if (input.kind === 'options') {
      if (removed.length) throw new BadRequestError('errors.optionsNotOfGroup')
      if (isGiven && group.kind !== 'options') throw new ConflictError('errors.setGiven')
      await convertToOptions(transaction, group)
      return { photoIds: [], isGone: false }
    }
    if (removed.length && isGiven) throw new ConflictError('errors.setGiven')
    const elements = await listSetElements(transaction, groupId)
    const elementIds = elements.map(element => element.id)
    const remaining = elementIds.filter(id => !removed.includes(id))
    if (removed.length && !remaining.length && !input.parts.length) {
      return { photoIds: await deleteRemovedElements(transaction, removed, elementIds), isGone: true }
    }
    assertPartsValid(input.parts, remaining)
    assertMoneyPlaced(input.parts, new Set(elements.filter(element => element.kind === 'money').map(element => element.id)))
    const photoIds = await deleteRemovedElements(transaction, removed, elementIds)
    if (!isGiven) await rebuildSet(transaction, group, input.parts)
    else if (group.kind !== 'set') throw new ConflictError('errors.setGiven')
    else await restyleGivenSet(transaction, groupId, input.parts)
    await saveSetUnits(transaction, group, input, quantityMode)
    return { photoIds, isGone: false }
  })
  for (const photoId of outcome.photoIds) await removeImage(ownerId, photoId)
  for (const giftId of removed) await recordAudit(actor, 'gift_deleted', { type: 'gift', id: giftId }, { set: groupId })
  if (outcome.isGone) return
  const alternatives = input.parts.reduce((sum, part) => sum + part.alternatives.length, 0)
  await recordAudit(actor, 'gift_updated', { type: 'gift', id: groupId }, { group: true, set: input.kind === 'set', parts: input.parts.length, alternatives, removed: removed.length })
}
