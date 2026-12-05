import type { Gift } from '#shared/contracts/gift'
import { reservationUpdateSchema } from '#shared/validation/gift'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readRouteUuid, readValidatedJson } from '#server/core/http/input'
import { buildViewer } from '#server/modules/auth/auth-context'
import { requireMember } from '#server/modules/auth/access-guards'
import { getGiftForViewer } from '#server/modules/gifts/gift-queries'
import { trackReservation } from '#server/modules/reservations/reservation-service'

/** Private tracking of my reservation: status and note. */
export default defineApiHandler(async (event): Promise<Gift> => {
  const auth = await requireMember(event)
  const giftId = readRouteUuid(event)
  await trackReservation(auth.account.id, giftId, await readValidatedJson(event, reservationUpdateSchema))
  return await getGiftForViewer(buildViewer(auth), giftId)
})
