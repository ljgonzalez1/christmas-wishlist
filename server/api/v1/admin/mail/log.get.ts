import type { MailLogEntry } from '#shared/contracts/admin'
import type { ItemList } from '#shared/contracts/common'
import { defineApiHandler, preventCaching } from '#server/core/http/api-handler'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { listRecentMail } from '#server/modules/mail/mail-log-service'

export default defineApiHandler(async (event): Promise<ItemList<MailLogEntry>> => {
  await requireAdmin(event)
  preventCaching(event)
  return { items: await listRecentMail() }
})
