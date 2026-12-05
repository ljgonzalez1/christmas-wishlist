import type { AuditEntry } from '#shared/contracts/admin'
import type { ItemList } from '#shared/contracts/common'
import { defineApiHandler, preventCaching } from '#server/core/http/api-handler'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { listRecentAudit } from '#server/modules/audit/audit-service'

export default defineApiHandler(async (event): Promise<ItemList<AuditEntry>> => {
  await requireAdmin(event)
  preventCaching(event)
  return await listRecentAudit()
})
