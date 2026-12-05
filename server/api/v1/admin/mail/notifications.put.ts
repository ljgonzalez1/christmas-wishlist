import type { MailSettingsView } from '#shared/contracts/admin'
import { mailNotificationsSchema } from '#shared/validation/admin-site'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { recordAudit } from '#server/modules/audit/audit-service'
import { getMailSettingsView, saveEnabledTemplates } from '#server/modules/mail/mail-settings-service'

/** Which notifications are sent (mandatory ones always are). */
export default defineApiHandler(async (event): Promise<MailSettingsView> => {
  const auth = await requireAdmin(event)
  await saveEnabledTemplates((await readValidatedJson(event, mailNotificationsSchema)).enabled)
  await recordAudit(buildRequestActor(event, auth), 'mail_notifications_updated', { type: 'settings', id: 'mail' })
  return await getMailSettingsView()
})
