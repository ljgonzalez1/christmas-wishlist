import type { Gift } from '#shared/contracts/gift'
import { giftPhotoOrderSchema } from '#shared/validation/gift-photos'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readRouteUuid, readValidatedJson } from '#server/core/http/input'
import { buildViewer } from '#server/modules/auth/auth-context'
import { requireMember } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { sortGiftPhotos, OWNER_PHOTO_CHANGES } from '#server/modules/gift-photos/gift-photo-service'
import { getGiftForViewer } from '#server/modules/gifts/gift-queries'

/** The item's photos in a new order ({ order: [photo ids] }): the first is the main one, the ones left out go. */
export default defineApiHandler(async (event): Promise<Gift> => {
  const auth = await requireMember(event)
  const giftId = readRouteUuid(event)
  const { order } = await readValidatedJson(event, giftPhotoOrderSchema)
  await sortGiftPhotos({ ownerId: auth.account.id, giftId, order, actor: buildRequestActor(event, auth), policy: OWNER_PHOTO_CHANGES })
  return await getGiftForViewer(buildViewer(auth), giftId)
})
