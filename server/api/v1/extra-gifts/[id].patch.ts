import type { ExtraGift } from '#shared/contracts/spending'
import { extraGiftUpdateSchema } from '#shared/validation/extra-gift'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readRouteUuid, readValidatedJson } from '#server/core/http/input'
import { buildViewer } from '#server/modules/auth/auth-context'
import { requireMember } from '#server/modules/auth/access-guards'
import { changeExtraGift, getOwnExtraGift } from '#server/modules/extra-gifts/extra-gift-service'

export default defineApiHandler(async (event): Promise<ExtraGift> => {
  const auth = await requireMember(event)
  const extraGiftId = readRouteUuid(event)
  await changeExtraGift(auth.account.id, extraGiftId, await readValidatedJson(event, extraGiftUpdateSchema))
  return await getOwnExtraGift(buildViewer(auth), extraGiftId)
})
