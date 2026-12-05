import type { Gift } from '#shared/contracts/gift'
import { defineApiHandler } from '#server/core/http/api-handler'
import { reservationCreateSchema } from '#shared/validation/gift'
import { readOptionalValidatedJson, readRouteUuid } from '#server/core/http/input'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { buildViewer } from '#server/modules/auth/auth-context'
import { requireMember } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { getGiftForViewer } from '#server/modules/gifts/gift-queries'
import { reserveGift } from '#server/modules/reservations/reservation-service'

/** Take units of a gift or claim a gift card (atomic: never more units than are left). Body optional: all free units. */
export default defineApiHandler(async (event): Promise<Gift> => {
  await enforceRateLimit(event, { name: 'reserve', limit: 60, windowMs: 10 * 60_000 })
  const auth = await requireMember(event)
  const giftId = readRouteUuid(event)
  const request = await readOptionalValidatedJson(event, reservationCreateSchema)
  await reserveGift(auth.account.id, giftId, request, buildRequestActor(event, auth))
  return await getGiftForViewer(buildViewer(auth), giftId)
}, { once: true })
