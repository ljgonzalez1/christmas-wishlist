import type { Gift } from '#shared/contracts/gift'
import { splitShareUpdateSchema } from '#shared/validation/split'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readRouteUuid, readValidatedJson } from '#server/core/http/input'
import { buildViewer } from '#server/modules/auth/auth-context'
import { requireMember } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { getGiftForViewer } from '#server/modules/gifts/gift-queries'
import { changeOwnShare } from '#server/modules/splits/split-participation-service'

/** An accepted participant changes the share they cover. */
export default defineApiHandler(async (event): Promise<Gift> => {
  const auth = await requireMember(event)
  const giftId = readRouteUuid(event)
  const { shareBasisPoints } = await readValidatedJson(event, splitShareUpdateSchema)
  await changeOwnShare(auth.account.id, giftId, shareBasisPoints, buildRequestActor(event, auth))
  return await getGiftForViewer(buildViewer(auth), giftId)
})
