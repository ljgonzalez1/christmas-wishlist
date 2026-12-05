import type { ItemList } from '#shared/contracts/common'
import type { Gift } from '#shared/contracts/gift'
import { giftListQuerySchema } from '#shared/validation/gift'
import { defineApiHandler, preventCaching } from '#server/core/http/api-handler'
import { readValidatedQuery } from '#server/core/http/input'
import { buildViewer } from '#server/modules/auth/auth-context'
import { requireMember } from '#server/modules/auth/access-guards'
import { searchGifts } from '#server/modules/gifts/gift-queries'

/** Gifts the member may see: the family's (filters, search, order) or their own. */
export default defineApiHandler(async (event): Promise<ItemList<Gift>> => {
  const auth = await requireMember(event)
  preventCaching(event)
  return { items: await searchGifts(buildViewer(auth), readValidatedQuery(event, giftListQuerySchema)) }
})
