import { describeTakeChoice, type UnitChoice } from '#shared/domain/gift-units'
import { createDeferredMessage } from '#shared/i18n/deferred-messages'
import { getDatabase } from '#server/core/database/connection'
import { BadRequestError, ConflictError, NotFoundError, ValidationError } from '#server/core/errors/app-errors'
import type { AuditActor } from '../audit/audit-actions'
import { recordAudit } from '../audit/audit-service'
import { claimReservation, deleteReservation } from '../reservations/reservation-repository'
import { assertReleaseAllowed } from '../settings/release-rule'
import { getSiteSettings } from '../settings/site-settings-service'
import { notifyCancelledParticipants } from '../splits/split-notifications'
import { listOpenParticipants, type CancelledParticipant } from '../splits/split-participant-repository'
import { findGroupForUpdate, listHeldOptionIds, listOfferedOptionIds } from './gift-group-repository'

/** Units of one option the giver chooses (missing: what the group allows by default, for a single option). */
export interface OptionPick {
  giftId: string
  quantity?: number
}

interface ResolvedPick {
  giftId: string
  quantity: number
}

function rejectTotal(choice: UnitChoice): never {
  const message = choice.min === choice.max
    ? createDeferredMessage('validation.unitsAll', { count: choice.max })
    : createDeferredMessage('validation.unitsChoice', { min: choice.min, max: choice.max })
  throw new ValidationError({ picks: message })
}

/** The chosen units together are within what the group allows now (exactly what is left when it goes all together). */
function resolvePicks(choice: UnitChoice, picks: OptionPick[]): ResolvedPick[] {
  const [single] = picks
  if (picks.length === 1 && single && single.quantity === undefined) return [{ giftId: single.giftId, quantity: choice.preset }]
  const resolved = picks.map(pick => ({ giftId: pick.giftId, quantity: pick.quantity ?? 0 }))
  const total = resolved.reduce((sum, pick) => sum + pick.quantity, 0)
  if (resolved.some(pick => !Number.isInteger(pick.quantity) || pick.quantity < 1) || total < choice.min || total > choice.max) rejectTotal(choice)
  return resolved
}

/**
 * Choosing among a group's options, atomically (the group row is locked before any option): the units chosen are
 * taken from what the group has left — all of it unless the admin's multiplier and the owner allow taking some — and
 * add to the options the giver already holds. The person asked for one of the options (or the group's quantity).
 */
export async function reserveGroupOptions(reserverId: string, groupId: string, picks: OptionPick[], actor: AuditActor): Promise<void> {
  const settings = await getSiteSettings()
  const units = await getDatabase().begin(async (transaction) => {
    const group = await findGroupForUpdate(transaction, groupId, reserverId)
    if (!group) throw new NotFoundError('errors.giftNotFound')
    if (group.ownerId === reserverId) throw new BadRequestError('errors.ownGift')
    // A set is given whole, with its choices (16.8.0: set-claim-service)
    if (group.kind === 'set') throw new BadRequestError('errors.setWhole')
    const offered = new Set(await listOfferedOptionIds(transaction, groupId))
    if (offered.size === 0 || picks.some(pick => !offered.has(pick.giftId))) throw new NotFoundError('errors.giftNotFound')
    const state = { quantity: group.quantity, reservedTotal: group.reservedTotal, heldByViewer: group.heldByViewer }
    const choice = describeTakeChoice(state, { quantityMode: settings.quantityMode, partialOk: group.partialOk })
    if (!choice) throw new ConflictError(group.reservedTotal > 0 ? 'errors.alreadyReserved' : 'errors.giftUnavailable')
    const resolved = resolvePicks(choice, picks)
    for (const pick of resolved) await claimReservation(transaction, pick.giftId, reserverId, pick.quantity, null)
    return resolved.reduce((sum, pick) => sum + pick.quantity, 0)
  })
  await recordAudit(actor, 'gift_reserved', { type: 'gift', id: groupId }, { units, group: true })
}

/** Gives back everything the giver holds of a group (each option's split is cancelled, its participants told). */
export async function releaseGroup(reserverId: string, groupId: string, actor: AuditActor): Promise<void> {
  await assertReleaseAllowed()
  const participants = await getDatabase().begin(async (transaction) => {
    const group = await findGroupForUpdate(transaction, groupId, reserverId)
    const held = group ? await listHeldOptionIds(transaction, groupId, reserverId) : []
    if (held.length === 0) throw new NotFoundError('errors.notReserved')
    const told: CancelledParticipant[] = []
    for (const giftId of held) {
      told.push(...await listOpenParticipants(transaction, giftId, reserverId))
      await deleteReservation(transaction, giftId, reserverId, 'reservation_released')
    }
    return told
  })
  notifyCancelledParticipants(participants)
  await recordAudit(actor, 'gift_released', { type: 'gift', id: groupId }, { group: true })
}
