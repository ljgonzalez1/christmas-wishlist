import { randomUUID } from 'node:crypto'
import { canOwnersSeeClaims, type ClaimPrivacy } from '#shared/domain/claim-privacy'
import { resolveSavedQuantity } from '#shared/domain/gift-units'
import { createDeferredMessage } from '#shared/i18n/deferred-messages'
import type { GiftCreate, GiftUpdate } from '#shared/validation/gift'
import type { QueryRunner } from '#server/core/database/connection'
import { ConflictError, NotFoundError, ValidationError } from '#server/core/errors/app-errors'
import type { GiftFields, GiftPlace, GiftRecord } from '../gifts/gift-types'
import type { SiteSettings } from '../settings/site-settings'
import { findGroupForUpdate, insertGroup, updateGroupUnits, type GiftGroupRecord } from './gift-group-repository'
import { findNextAlternativePosition, findNextPartPosition, insertAlternative, insertPart, listGroupParts, listSetElements } from './gift-part-repository'

interface UnitsInput {
  quantity?: number
  partialOk?: boolean | null
}

type GroupingRules = Pick<SiteSettings, 'quantityMode'> & ClaimPrivacy

async function findOwnedGroup(runner: QueryRunner, groupId: string, ownerId: string): Promise<GiftGroupRecord> {
  const group = await findGroupForUpdate(runner, groupId, null)
  if (!group || group.ownerId !== ownerId) throw new NotFoundError('errors.groupNotFound')
  return group
}

/**
 * The group's units as the request leaves them: the multiplier applies to every option. Off, the count stays; it
 * never drops below what givers took (the owner without claim visibility learns only that it cannot go that low).
 */
function resolveGroupUnits(group: GiftGroupRecord, input: UnitsInput, rules: GroupingRules): { quantity: number, partialOk: boolean } {
  const quantity = resolveSavedQuantity(input.quantity, group.quantity, rules.quantityMode)
  const isAnswered = typeof input.partialOk === 'boolean' && rules.quantityMode === 'available'
  if (quantity > 1 && group.quantity === 1 && !isAnswered && rules.quantityMode === 'available') {
    throw new ValidationError({ partialOk: createDeferredMessage('validation.partialChoice') })
  }
  if (quantity < group.reservedTotal) {
    const message = canOwnersSeeClaims(rules) ? createDeferredMessage('errors.unitsTaken', { count: group.reservedTotal }) : createDeferredMessage('errors.unitsKept')
    throw new ValidationError({ quantity: message })
  }
  return { quantity, partialOk: isAnswered ? input.partialOk === true : group.partialOk }
}

const NO_PLACE: GiftPlace = { groupId: null, partId: null, alternativeId: null }

type SetPlace = Pick<GiftPlace, 'partId' | 'alternativeId'>

/**
 * An element's place in a set (16.8.0): the part named (one more choice of it, as an alternative of one unit at its
 * end: 16.9.0) or a new part of its own at the end (always included; 16.11.1: or optional, "maybe D"). Nothing for a
 * group of options. Alternatives sharing units and other units are arranged afterwards on the set itself.
 */
async function resolveSetPart(runner: QueryRunner, group: Pick<GiftGroupRecord, 'id' | 'kind'>, partId: string | null | undefined, isOptional = false, kind: GiftFields['kind'] = 'item'): Promise<SetPlace> {
  if (group.kind !== 'set') return { partId: null, alternativeId: null }
  let targetPart = partId ?? null
  if (targetPart) {
    const parts = await listGroupParts(runner, group.id)
    if (!parts.some(part => part.id === targetPart)) throw new NotFoundError('errors.groupNotFound')
    // 16.14.0: one money per part of a pack
    const isMoneyTaken = kind === 'money' && (await listSetElements(runner, group.id)).some(element => element.partId === targetPart && element.kind === 'money')
    if (isMoneyTaken) throw new ValidationError({ partId: createDeferredMessage('validation.packMoneyOnce') })
  }
  else {
    targetPart = randomUUID()
    await insertPart(runner, { id: targetPart, groupId: group.id, position: await findNextPartPosition(runner, group.id), label: null, pickMin: isOptional ? 0 : 1, pickMax: 1 })
  }
  const alternativeId = randomUUID()
  await insertAlternative(runner, { id: alternativeId, partId: targetPart, position: await findNextAlternativePosition(runner, targetPart), units: 1 })
  return { partId: targetPart, alternativeId }
}

/** 16.14.0: money and gift cards join a pack (combined gift) only; a group of options holds ordinary gifts. */
function assertKindFitsGroup(kind: GiftFields['kind'], groupKind: 'options' | 'set'): void {
  if (kind !== 'item' && groupKind !== 'set') throw new ValidationError({ groupId: createDeferredMessage('validation.groupOnlyItems') })
}

async function joinExistingGroup(runner: QueryRunner, groupId: string, ownerId: string, input: UnitsInput & Pick<GiftUpdate, 'partId' | 'optionalPart'>, rules: GroupingRules, kind: GiftFields['kind'] = 'item'): Promise<GiftPlace> {
  const group = await findOwnedGroup(runner, groupId, ownerId)
  assertKindFitsGroup(kind, group.kind)
  // 16.14.0: said before the database refuses it (which answered with an unexplained 500)
  if (group.kind === 'set' && group.reservedTotal > 0) throw new ConflictError('errors.setGiven')
  if (input.quantity !== undefined || typeof input.partialOk === 'boolean') {
    const units = resolveGroupUnits(group, input, rules)
    await updateGroupUnits(runner, group.id, units.quantity, units.partialOk)
  }
  return { groupId: group.id, ...await resolveSetPart(runner, group, input.partId, input.optionalPart === true, kind) }
}

async function createGroup(runner: QueryRunner, ownerId: string, name: string, kind: 'options' | 'set', fields: GiftFields): Promise<GiftPlace> {
  assertKindFitsGroup(fields.kind, kind)
  const id = randomUUID()
  // A pack started by money or a gift card is asked once (its units are the pack's; theirs are always 1)
  const quantity = fields.kind === 'item' ? fields.quantity : 1
  await insertGroup(runner, { id, ownerId, name, kind, quantity, partialOk: fields.partialOk })
  return { groupId: id, ...await resolveSetPart(runner, { id, kind }, null) }
}

/**
 * Where a new gift goes: a new group or set (with the request's units), one of the owner's groups, or nowhere. 16.14.0:
 * money and gift cards too, into a pack (a set) only; their own units stay 1 (a pack's units are whole packs).
 */
export async function assignNewGiftGroup(runner: QueryRunner, ownerId: string, input: GiftCreate, fields: GiftFields, rules: GroupingRules): Promise<GiftPlace> {
  if (input.newGroupName) return await createGroup(runner, ownerId, input.newGroupName, input.newGroupKind ?? 'options', fields)
  if (!input.groupId) return NO_PLACE
  const units = fields.kind === 'item' ? input : { partId: input.partId, optionalPart: input.optionalPart }
  return await joinExistingGroup(runner, input.groupId, ownerId, units, rules, fields.kind)
}

/** Whether the change moves the gift into another group, a new one, out of its group, or (16.8.0) to another part. */
export function isGroupChange(gift: GiftRecord, changes: GiftUpdate): boolean {
  const isPartChange = 'partId' in changes && !!gift.partId && (changes.partId ?? null) !== gift.partId
  return !!changes.newGroupName || ('groupId' in changes && (changes.groupId ?? null) !== gift.groupId) || isPartChange
}

/**
 * A gift someone gives stays where it is: its givers chose it among those options. Nothing joins, leaves or changes
 * part in a set somebody gives (16.8.0: its composition stays as they chose it).
 */
export function assertGroupMoveAllowed(gift: GiftRecord, changes: GiftUpdate): void {
  if (!isGroupChange(gift, changes)) return
  if (gift.optionReservedTotal > 0) throw new ConflictError('errors.optionHeld')
  if (gift.groupKind === 'set' && gift.reservedTotal > 0) throw new ConflictError('errors.setGiven')
}

/**
 * Where an edited gift ends up. Staying, a change of units goes to its group. Moving needs the option free of givers
 * (the database refuses too); into a group it takes that group's units (or sets them, when sent).
 */
export async function assignChangedGiftGroup(runner: QueryRunner, gift: GiftRecord, changes: GiftUpdate, fields: GiftFields, rules: GroupingRules): Promise<GiftPlace> {
  // Money and gift cards stay where they are: on their own, or in their pack (16.14.0)
  if (gift.kind !== 'item') {
    if (isGroupChange(gift, changes)) throw new ValidationError({ groupId: createDeferredMessage('validation.groupOnlyItems') })
    return { groupId: gift.groupId, partId: gift.partId, alternativeId: gift.alternativeId }
  }
  if (!isGroupChange(gift, changes)) {
    const isUnitsChange = 'quantity' in changes || 'partialOk' in changes
    if (gift.groupId && isUnitsChange) await updateGroupUnits(runner, gift.groupId, fields.quantity, fields.partialOk)
    return { groupId: gift.groupId, partId: gift.partId, alternativeId: gift.alternativeId }
  }
  assertGroupMoveAllowed(gift, changes)
  if (changes.newGroupName) return await createGroup(runner, gift.ownerId, changes.newGroupName, changes.newGroupKind ?? 'options', fields)
  const groupId = 'groupId' in changes ? changes.groupId ?? null : gift.groupId
  return groupId ? await joinExistingGroup(runner, groupId, gift.ownerId, changes, rules) : NO_PLACE
}
