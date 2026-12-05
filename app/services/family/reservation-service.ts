import type { ActionResult } from '#shared/contracts/common'
import type { Gift, ReservationsPage } from '#shared/contracts/gift'
import type { z } from '#shared/validation/primitives'
import type { giverRevealSchema, reservationCreateSchema, reservationUpdateSchema } from '#shared/validation/gift'
import type { ApiClient } from '../api/api-client'

export type ReservationCreateRequest = z.input<typeof reservationCreateSchema>
export type ReservationUpdateRequest = z.input<typeof reservationUpdateSchema>
export type GiverRevealRequest = z.input<typeof giverRevealSchema>

/** Reserving a gift (some or all of its units, a gift card's amount), tracking it until delivery, and (optionally) telling its owner who gives it. */
export interface ReservationService {
  fetchReservations(): Promise<ReservationsPage>
  /** Units of an item (missing: every free one) or a gift card's amount */
  reserveGift(giftId: string, request?: ReservationCreateRequest): Promise<Gift>
  /** Some units back (missing: everything the viewer holds) */
  releaseGift(giftId: string, quantity?: number): Promise<ActionResult>
  updateReservation(giftId: string, request: ReservationUpdateRequest): Promise<Gift>
  chooseGiverReveal(giftId: string, request: GiverRevealRequest): Promise<Gift>
}

function buildReservationPath(giftId: string, suffix: string): string {
  return `/gifts/${encodeURIComponent(giftId)}${suffix}`
}

export function createReservationService(api: ApiClient): ReservationService {
  return {
    fetchReservations: () => api.get<ReservationsPage>('/reservations'),
    reserveGift: (giftId, request) => api.post<Gift>(buildReservationPath(giftId, '/reservation'), request ?? {}),
    releaseGift: (giftId, quantity) => api.delete<ActionResult>(buildReservationPath(giftId, quantity === undefined ? '/reservation' : `/reservation?quantity=${quantity}`)),
    updateReservation: (giftId, request) => api.patch<Gift>(buildReservationPath(giftId, '/reservation'), request),
    chooseGiverReveal: (giftId, request) => api.put<Gift>(buildReservationPath(giftId, '/reveal'), request),
  }
}
