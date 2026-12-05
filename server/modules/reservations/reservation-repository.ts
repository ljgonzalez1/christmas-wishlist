import type { ReservationStatus } from '#shared/constants/statuses'
import type { QueryRunner } from '#server/core/database/connection'

/**
 * Takes units of a gift (or claims a gift card for an amount) when it is not the reserver's own, not received and its
 * owner is active. Taking more later adds to the units the giver already holds (one row per giver and gift); the
 * database refuses more units than are left.
 */
export async function claimReservation(runner: QueryRunner, giftId: string, reserverId: string, units: number, amount: number | null): Promise<void> {
  await runner`
    INSERT INTO gift_reservations (gift_id, reserver_id, quantity, amount)
    SELECT gift.id, ${reserverId}, ${units}, ${amount} FROM gifts gift JOIN users owner ON owner.id = gift.owner_id
     WHERE gift.id = ${giftId} AND gift.owner_id <> ${reserverId} AND NOT gift.received AND owner.status = 'active' AND owner.role = 'user'
    ON CONFLICT (gift_id, reserver_id) DO UPDATE SET quantity = gift_reservations.quantity + EXCLUDED.quantity`
}

/** Gives back some units, keeping the reservation (its split, tracking and note stay). */
export async function reduceReservation(runner: QueryRunner, giftId: string, reserverId: string, units: number): Promise<void> {
  await runner`UPDATE gift_reservations SET quantity = quantity - ${units} WHERE gift_id = ${giftId} AND reserver_id = ${reserverId} AND quantity > ${units}`
}

/** Releasing everything cancels that giver's open split invitations (database trigger, with this reason). */
export async function deleteReservation(runner: QueryRunner, giftId: string, reserverId: string, cancelReason: string): Promise<void> {
  await runner`SELECT set_config('lista.cancel_reason', ${cancelReason}, true)`
  await runner`DELETE FROM gift_reservations WHERE gift_id = ${giftId} AND reserver_id = ${reserverId}`
  await runner`SELECT set_config('lista.cancel_reason', '', true)`
}

export async function updateReservationTracking(runner: QueryRunner, giftId: string, reserverId: string, status: ReservationStatus, note: string | null): Promise<void> {
  await runner`UPDATE gift_reservations SET status = ${status}, note = ${note} WHERE gift_id = ${giftId} AND reserver_id = ${reserverId}`
}

/** What the giver really paid for their part (null: the asked price counts again). */
export async function updateReservationPaidAmount(runner: QueryRunner, giftId: string, reserverId: string, paidAmount: number | null): Promise<void> {
  await runner`UPDATE gift_reservations SET paid_amount = ${paidAmount} WHERE gift_id = ${giftId} AND reserver_id = ${reserverId}`
}

/** A gift card's amount (the database checks it against the card's current range). */
export async function updateReservationAmount(runner: QueryRunner, giftId: string, reserverId: string, amount: number): Promise<void> {
  await runner`UPDATE gift_reservations SET amount = ${amount} WHERE gift_id = ${giftId} AND reserver_id = ${reserverId}`
}

export async function updateReserverReveal(runner: QueryRunner, giftId: string, reserverId: string, isRevealed: boolean): Promise<void> {
  await runner`
    UPDATE gift_reservations SET reveal_giver = ${isRevealed}, reveal_confirmed_at = ${isRevealed ? new Date() : null}
     WHERE gift_id = ${giftId} AND reserver_id = ${reserverId}`
}

/** Owners of gifts this account reserved and people who reserved its gifts are affected when it leaves. */
export interface ReleasedReservation {
  reserverId: string
  giftName: string
}

export async function listReservationsOfOwnedGifts(runner: QueryRunner, ownerId: string): Promise<ReleasedReservation[]> {
  return await runner<ReleasedReservation[]>`
    SELECT reservation.reserver_id, COALESCE(gift.name, '') AS gift_name
      FROM gift_reservations reservation JOIN gifts gift ON gift.id = reservation.gift_id
      JOIN users reserver ON reserver.id = reservation.reserver_id AND reserver.status = 'active'
     WHERE gift.owner_id = ${ownerId}`
}
