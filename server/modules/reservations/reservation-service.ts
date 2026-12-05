import { describeReleaseChoice, describeTakeChoice, resolveUnits, type UnitChoice, type UnitsRules, type UnitsState } from '#shared/domain/gift-units'
import type { ReservationCreate, ReservationRelease, ReservationUpdate } from '#shared/validation/gift'
import { createDeferredMessage } from '#shared/i18n/deferred-messages'
import { formatMoney } from '#shared/i18n/money-format'
import { getDatabase } from '#server/core/database/connection'
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError, ValidationError } from '#server/core/errors/app-errors'
import type { AuditActor } from '../audit/audit-actions'
import { recordAudit } from '../audit/audit-service'
import { assertReleaseAllowed } from '../settings/release-rule'
import { findGift, findGiftForUpdate } from '../gifts/gift-repository'
import { isGivenForAmount } from '../gifts/gift-kind-rules'
import type { GiftRecord } from '../gifts/gift-types'
import type { SiteSettings } from '../settings/site-settings'
import { getSiteSettings } from '../settings/site-settings-service'
import { notifyCancelledParticipants } from '../splits/split-notifications'
import { findAcceptedParticipationId, updateParticipantReveal } from '../splits/split-repository'
import { listOpenParticipants } from '../splits/split-participant-repository'
import { releaseGroup, reserveGroupOptions } from '../gift-groups/group-reservation-service'
import {
  claimReservation, deleteReservation, reduceReservation, updateReservationAmount, updateReservationPaidAmount, updateReservationTracking, updateReserverReveal,
} from './reservation-repository'

/** Why a reservation did not happen, told without revealing more than needed. */
function explainUnavailableGift(gift: GiftRecord | null, reserverId: string): never {
  if (!gift) throw new NotFoundError('errors.giftNotFound')
  if (gift.ownerId === reserverId) throw new BadRequestError('errors.ownGift')
  if (gift.kind === 'money') throw new BadRequestError('errors.moneyNotReservable')
  if (gift.kind === 'giftcard' && gift.reserverId === reserverId) throw new ConflictError('errors.alreadyYours')
  throw new ConflictError(gift.reservedTotal > 0 ? 'errors.alreadyReserved' : 'errors.giftUnavailable')
}

/** The units in play (an option's are its group's): how many, taken by everybody, and the viewer's own. */
function describeUnits(gift: GiftRecord): UnitsState {
  return { quantity: gift.quantity, reservedTotal: gift.reservedTotal, heldByViewer: gift.heldByViewer }
}

/** What the viewer holds of this gift itself (of this option, for a group). */
function readOwnUnits(gift: GiftRecord, viewerId: string): number {
  return gift.reserverId === viewerId ? gift.reservationQuantity ?? 0 : 0
}

function readUnitsRules(gift: GiftRecord, settings: SiteSettings): UnitsRules {
  return { quantityMode: settings.quantityMode, partialOk: gift.partialOk }
}

export function resolveOrReject(choice: UnitChoice, requested: number | undefined): number {
  const units = resolveUnits(choice, requested)
  if (units === null) {
    const message = choice.min === choice.max
      ? createDeferredMessage('validation.unitsAll', { count: choice.max })
      : createDeferredMessage('validation.unitsChoice', { min: choice.min, max: choice.max })
    throw new ValidationError({ quantity: message })
  }
  return units
}

/**
 * A gift card's amount fits its current range. 16.14.0: the money and gift cards of a pack are given for the total of
 * their units (`units`), each unit inside the range.
 */
function resolveCardAmount(gift: GiftRecord, amount: number | undefined, settings: SiteSettings, units = 1): number | null {
  if (!isGivenForAmount(gift)) return null
  const min = (gift.amountMin ?? 0) * units
  const max = (gift.amountMax ?? 0) * units
  // Never under the minimum; above the maximum is allowed (the page asked the giver to confirm it)
  if (amount === undefined || amount < min) {
    const format = (value: number): string => formatMoney(value, settings.currency, settings.defaultLocale)
    throw new ValidationError({ amount: createDeferredMessage('validation.giftcardAmount', { min: format(min), max: format(max) }) })
  }
  return amount
}

/**
 * Atomic (the gift row is locked): units are taken from what is left — all of them unless the admin's multiplier
 * and the owner allow taking some — and add up to what the giver already holds. A gift card is claimed once.
 */
export async function reserveGift(reserverId: string, giftId: string, request: ReservationCreate, actor: AuditActor): Promise<void> {
  const located = await findGift(getDatabase(), giftId)
  // A set's element is never given alone (16.8.0); an option is taken as a choice in its group (the units are the group's)
  if (located?.groupKind === 'set') throw new BadRequestError('errors.setWhole')
  if (located?.groupId) return await reserveGroupOptions(reserverId, located.groupId, [{ giftId, quantity: request.quantity }], actor)
  const settings = await getSiteSettings()
  const holder = await getDatabase().begin(async (transaction) => {
    const gift = await findGiftForUpdate(transaction, giftId, reserverId)
    if (!gift || gift.withdrawnAt || gift.kind === 'money' || gift.ownerId === reserverId) return { gift, units: 0 }
    const choice = describeTakeChoice(describeUnits(gift), readUnitsRules(gift, settings))
    if (!choice) return { gift, units: 0 }
    const units = resolveOrReject(choice, request.quantity)
    await claimReservation(transaction, giftId, reserverId, units, resolveCardAmount(gift, request.amount, settings))
    return { gift: await findGiftForUpdate(transaction, giftId, reserverId), units }
  })
  if (holder.units === 0 || holder.gift?.reserverId !== reserverId) explainUnavailableGift(holder.gift, reserverId)
  await recordAudit(actor, 'gift_reserved', { type: 'gift', id: giftId }, { units: holder.units })
}

async function findOwnReservation(reserverId: string, giftId: string): Promise<GiftRecord> {
  const gift = await findGift(getDatabase(), giftId, reserverId)
  if (!gift || gift.reservedTotal === 0) throw new NotFoundError('errors.notReserved')
  if (gift.reserverId !== reserverId) throw new ForbiddenError('errors.onlyReserver')
  return gift
}

/**
 * An option gives back units of itself only: all of them at most and, when the group goes all together, only if they
 * are everything the giver holds of the group (otherwise the whole group is released at once).
 */
function limitToOption(gift: GiftRecord, choice: UnitChoice, ownUnits: number): UnitChoice {
  if (!gift.groupId) return choice
  if (choice.min > ownUnits) throw new ValidationError({ quantity: createDeferredMessage('validation.releaseWholeGroup') })
  return { min: Math.min(choice.min, ownUnits), max: ownUnits, preset: ownUnits }
}

/** "deleted" when the owner had withdrawn the gift and nobody holds it any more; "kept" after giving back some units. */
export type ReleaseOutcome = 'released' | 'deleted' | 'reduced'

/**
 * Only whoever holds units gives them back: all of them, or some when the multiplier and the owner allow it.
 * Releasing everything cancels that giver's split (its participants are told; see gift_withdrawn_cleanup).
 */
export async function releaseGift(reserverId: string, giftId: string, request: ReservationRelease, actor: AuditActor): Promise<ReleaseOutcome> {
  // A set is given back whole, every element at once (16.8.0)
  const located = await findGift(getDatabase(), giftId, reserverId)
  if (located?.groupKind === 'set' && located.groupId && located.reserverId === reserverId) {
    await releaseGroup(reserverId, located.groupId, actor)
    return 'released'
  }
  await assertReleaseAllowed()
  const settings = await getSiteSettings()
  const release = await getDatabase().begin(async (transaction) => {
    const gift = await findGiftForUpdate(transaction, giftId, reserverId)
    if (!gift || gift.reservedTotal === 0) throw new NotFoundError('errors.notReserved')
    if (gift.reserverId !== reserverId) throw new ForbiddenError('errors.onlyReserver')
    const ownUnits = readOwnUnits(gift, reserverId)
    const units = resolveOrReject(limitToOption(gift, describeReleaseChoice(describeUnits(gift), readUnitsRules(gift, settings))!, ownUnits), request.quantity)
    if (units < ownUnits) {
      await reduceReservation(transaction, giftId, reserverId, units)
      return { participants: [], outcome: 'reduced' as const, units }
    }
    const participants = await listOpenParticipants(transaction, giftId, reserverId)
    await deleteReservation(transaction, giftId, reserverId, 'reservation_released')
    const isLastHolder = gift.reserverCount === 1
    return { participants, outcome: gift.withdrawnAt && isLastHolder ? 'deleted' as const : 'released' as const, units }
  })
  notifyCancelledParticipants(release.participants)
  await recordAudit(actor, 'gift_released', { type: 'gift', id: giftId }, { units: release.units })
  return release.outcome
}

/** Private tracking: reserved → purchased → wrapped → delivered, a note, a gift card's amount and the price really paid. */
export async function trackReservation(reserverId: string, giftId: string, changes: ReservationUpdate): Promise<void> {
  const gift = await findOwnReservation(reserverId, giftId)
  const database = getDatabase()
  if (changes.amount !== undefined && changes.amount !== gift.reservationAmount) {
    const amount = resolveCardAmount(gift, changes.amount, await getSiteSettings(), gift.reservationQuantity ?? 1)
    if (amount === null) throw new BadRequestError('errors.amountOnlyCards')
    await updateReservationAmount(database, giftId, reserverId, amount)
  }
  if (changes.paidAmount !== undefined && changes.paidAmount !== gift.reservationPaidAmount) {
    await updateReservationPaidAmount(database, giftId, reserverId, changes.paidAmount)
  }
  const note = 'note' in changes ? changes.note ?? null : gift.reservationNote
  await updateReservationTracking(database, giftId, reserverId, changes.status ?? gift.reservationStatus ?? 'reserved', note)
}

export interface RevealChoice {
  reveal: boolean
  confirm?: true
}

/**
 * Reveals (or hides again) to the owner who gives the gift. Off by default; turning it on needs an explicit
 * confirmation and the admin's permission. Each giver and each accepted participant decide for themselves.
 */
export async function chooseGiverReveal(userId: string, giftId: string, choice: RevealChoice, actor: AuditActor): Promise<void> {
  if (choice.reveal && !(await getSiteSettings()).allowGiverReveal) throw new ForbiddenError('errors.revealNotAllowed')
  if (choice.reveal && choice.confirm !== true) throw new ValidationError({ confirm: createDeferredMessage('errors.revealNeedsConfirm') })
  const database = getDatabase()
  const gift = await findGift(database, giftId, userId)
  if (gift?.reserverId === userId) await updateReserverReveal(database, giftId, userId, choice.reveal)
  else if (await findAcceptedParticipationId(database, giftId, userId)) await updateParticipantReveal(database, giftId, userId, choice.reveal)
  else throw new NotFoundError()
  await recordAudit(actor, choice.reveal ? 'giver_revealed' : 'giver_hidden', { type: 'gift', id: giftId })
}
