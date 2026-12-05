import type { Gift } from '#shared/contracts/gift'
import { defineApiHandler, preventCaching } from '#server/core/http/api-handler'
import { readRouteUuid } from '#server/core/http/input'
import { buildViewer } from '#server/modules/auth/auth-context'
import { requireMember } from '#server/modules/auth/access-guards'
import { getGiftForViewer } from '#server/modules/gifts/gift-queries'

export default defineApiHandler(async (event): Promise<Gift> => {
  const auth = await requireMember(event)
  preventCaching(event)
  return await getGiftForViewer(buildViewer(auth), readRouteUuid(event))
})
