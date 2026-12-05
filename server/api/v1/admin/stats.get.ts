import type { AdminStats } from '#shared/contracts/admin'
import { defineApiHandler, preventCaching } from '#server/core/http/api-handler'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { getAdminStats } from '#server/modules/system/admin-system-service'

/** Aggregate figures only: the admin sees nobody's lists, gifts or reservations. */
export default defineApiHandler(async (event): Promise<AdminStats> => {
  await requireAdmin(event)
  preventCaching(event)
  return await getAdminStats()
})
