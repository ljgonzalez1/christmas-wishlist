import type { AdminGiftView } from '#shared/contracts/admin-gifts'
import { adminGiftViewQuerySchema } from '#shared/validation/admin-gifts'
import { defineApiHandler, preventCaching } from '#server/core/http/api-handler'
import { readRouteUuid, readValidatedQuery } from '#server/core/http/input'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { getAdminGiftView } from '#server/modules/admin-gifts/admin-gift-service'

/** A member's gift as its owner sees it (?as=owner) or as anybody who could give it (?as=giver). */
export default defineApiHandler(async (event): Promise<AdminGiftView> => {
  const auth = await requireAdmin(event)
  preventCaching(event)
  const { as } = readValidatedQuery(event, adminGiftViewQuerySchema)
  return await getAdminGiftView(readRouteUuid(event), as, auth.sessionId)
})
