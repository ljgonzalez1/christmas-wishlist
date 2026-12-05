import type { AdminSystemInfo } from '#shared/contracts/admin'
import { defineApiHandler, preventCaching } from '#server/core/http/api-handler'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { getAdminSystemInfo } from '#server/modules/system/admin-system-service'

export default defineApiHandler(async (event): Promise<AdminSystemInfo> => {
  await requireAdmin(event)
  preventCaching(event)
  return await getAdminSystemInfo()
})
