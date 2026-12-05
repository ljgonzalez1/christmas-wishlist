import type { MailSettingsView } from '#shared/contracts/admin'
import { defineApiHandler, preventCaching } from '#server/core/http/api-handler'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { getMailSettingsView } from '#server/modules/mail/mail-settings-service'

/** The mail configuration (secrets are never returned, only whether they exist). */
export default defineApiHandler(async (event): Promise<MailSettingsView> => {
  await requireAdmin(event)
  preventCaching(event)
  return await getMailSettingsView()
})
