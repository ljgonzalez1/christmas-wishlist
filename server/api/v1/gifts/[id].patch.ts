import type { Gift } from '#shared/contracts/gift'
import { giftUpdateSchema } from '#shared/validation/gift'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readRouteUuid, readValidatedJson } from '#server/core/http/input'
import { buildViewer } from '#server/modules/auth/auth-context'
import { requireMember } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { getGiftForViewer } from '#server/modules/gifts/gift-queries'
import { changeGift } from '#server/modules/gifts/gift-service'

/** Only the owner edits, and only while nobody reserved it ("received" can always be set). */
export default defineApiHandler(async (event): Promise<Gift> => {
  const auth = await requireMember(event)
  const giftId = readRouteUuid(event)
  await changeGift(auth.account.id, giftId, await readValidatedJson(event, giftUpdateSchema), buildRequestActor(event, auth))
  return await getGiftForViewer(buildViewer(auth), giftId)
})
