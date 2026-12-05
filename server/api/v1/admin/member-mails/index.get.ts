import type { AdminMailOverview } from '#shared/contracts/member-mails'
import { defineApiHandler } from '#server/core/http/api-handler'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { getAdminMailOverview } from '#server/modules/member-mails/admin-mail-service'

/** 16.9.0: every member and what their own count of admin e-mails allows now. */
export default defineApiHandler(async (event): Promise<AdminMailOverview> => {
  await requireAdmin(event)
  return await getAdminMailOverview()
})
