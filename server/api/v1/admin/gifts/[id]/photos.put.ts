import type { Gift } from '#shared/contracts/gift'
import { giftPhotoOrderSchema } from '#shared/validation/gift-photos'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readRouteUuid, readValidatedJson } from '#server/core/http/input'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { sortGiftPhotosAsAdmin } from '#server/modules/admin-gifts/admin-gift-service'

/** A member's item photos in a new order, set by the admin for them ({ order: [photo ids] }; the ones left out go). */
export default defineApiHandler(async (event): Promise<Gift> => {
  const auth = await requireAdmin(event)
  const giftId = readRouteUuid(event)
  const { order } = await readValidatedJson(event, giftPhotoOrderSchema)
  return await sortGiftPhotosAsAdmin(giftId, order, buildRequestActor(event, auth), auth.sessionId)
})
