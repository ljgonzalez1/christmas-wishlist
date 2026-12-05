import { createDeferredMessage } from '#shared/i18n/deferred-messages'
import { mailSettingsSchema } from '#shared/validation/admin-site'
import { ValidationError } from '#server/core/errors/app-errors'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { translateForRequest } from '#server/core/i18n/request-translation'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { recordAudit } from '#server/modules/audit/audit-service'
import { getMailSettings, saveMailSettings } from '#server/modules/mail/mail-settings-service'
import { findSmtpConnectionProblem } from '#server/modules/mail/mail-transport'
import type { MailSettingsSaved } from '#shared/contracts/admin'

/** Saves the mail server configuration (secrets encrypted; an empty secret keeps the current one). */
export default defineApiHandler(async (event): Promise<MailSettingsSaved> => {
  const auth = await requireAdmin(event)
  const body = await readValidatedJson(event, mailSettingsSchema)
  if (body.transport === 'smtp' && !body.host) throw new ValidationError({ host: createDeferredMessage('validation.host') })
  await saveMailSettings({ ...body, webViewBaseUrl: body.webViewBaseUrl?.replace(/\/+$/, '') })
  await recordAudit(buildRequestActor(event, auth), 'mail_settings_updated', { type: 'settings', id: 'mail' }, {
    transport: body.transport, host: body.host, port: body.port,
  })
  return { message: translateForRequest(event, 'admin.mail.saved'), warning: await findSmtpConnectionProblem(await getMailSettings()) }
})
