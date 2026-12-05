import type { ItemList } from '#shared/contracts/common'
import type { ExtraGift } from '#shared/contracts/spending'
import { defineApiHandler, preventCaching } from '#server/core/http/api-handler'
import { buildViewer } from '#server/modules/auth/auth-context'
import { requireMember } from '#server/modules/auth/access-guards'
import { listOwnExtraGifts } from '#server/modules/extra-gifts/extra-gift-service'

export default defineApiHandler(async (event): Promise<ItemList<ExtraGift>> => {
  const auth = await requireMember(event)
  preventCaching(event)
  return { items: await listOwnExtraGifts(buildViewer(auth)) }
})
