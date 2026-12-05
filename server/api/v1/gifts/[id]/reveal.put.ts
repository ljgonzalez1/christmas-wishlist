import type { Gift } from '#shared/contracts/gift'
import { giverRevealSchema } from '#shared/validation/gift'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readRouteUuid, readValidatedJson } from '#server/core/http/input'
import { buildViewer } from '#server/modules/auth/auth-context'
import { requireMember } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { getGiftForViewer } from '#server/modules/gifts/gift-queries'
import { chooseGiverReveal } from '#server/modules/reservations/reservation-service'

/** Reveal to the owner who gives the gift (off by default; needs explicit confirmation and the admin's permission). */
export default defineApiHandler(async (event): Promise<Gift> => {
  const auth = await requireMember(event)
  const giftId = readRouteUuid(event)
  await chooseGiverReveal(auth.account.id, giftId, await readValidatedJson(event, giverRevealSchema), buildRequestActor(event, auth))
  return await getGiftForViewer(buildViewer(auth), giftId)
})
