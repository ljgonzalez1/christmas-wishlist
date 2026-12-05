import type { AdminAccountView } from '#shared/contracts/admin'
import { defineApiHandler, preventCaching } from '#server/core/http/api-handler'
import { readRouteUuid } from '#server/core/http/input'
import { buildViewer } from '#server/modules/auth/auth-context'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { getMemberAccountView } from '#server/modules/membership/admin-accounts-service'

export default defineApiHandler(async (event): Promise<AdminAccountView> => {
  const auth = await requireAdmin(event)
  preventCaching(event)
  return await getMemberAccountView(readRouteUuid(event), buildViewer(auth))
})
