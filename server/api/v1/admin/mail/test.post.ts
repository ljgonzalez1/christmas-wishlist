import type { ActionResult } from '#shared/contracts/common'
import { mailTestSchema } from '#shared/validation/admin-site'
import { findCanonicalOrigin, hasPublicCanonicalOrigin } from '#server/core/config/site-links'
import { defineApiHandler } from '#server/core/http/api-handler'
import { resolveRequestLocale } from '#server/core/i18n/request-locale'
import { readValidatedJson } from '#server/core/http/input'
import { translateForRequest } from '#server/core/i18n/request-translation'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { recordAudit } from '#server/modules/audit/audit-service'
import { buildAddressRecipient } from '#server/modules/mail/mail-recipients'
import { sendMailOrFail } from '#server/modules/mail/mail-sender'
import { getMailSettings } from '#server/modules/mail/mail-settings-service'
import { buildTestMail } from '#server/modules/mail/messages/system-mails'

/**
 * A test e-mail with the current configuration (even if the template is switched off). The answer says where its
 * links point and whether the "open in the browser" link went with it, so a wrong address shows at once.
 */
export default defineApiHandler(async (event): Promise<ActionResult> => {
  await enforceRateLimit(event, { name: 'mail-test', limit: 10, windowMs: 10 * 60_000 })
  const auth = await requireAdmin(event)
  const { to } = await readValidatedJson(event, mailTestSchema)
  await recordAudit(buildRequestActor(event, auth), 'mail_test', null, { to })
  const outcome = await sendMailOrFail(buildTestMail(buildAddressRecipient(to, auth.account.name, resolveRequestLocale(event))), { ignoreDisabledTemplate: true, revealError: true })
  const settings = await getMailSettings()
  const notes = [translateForRequest(event, hasPublicCanonicalOrigin() ? 'api.mailTestLinks' : 'api.mailTestLocalLinks', { origin: findCanonicalOrigin() })]
  // Only a message that really left (or was logged) says whether the link went with it
  if (outcome.status !== 'skipped') {
    notes.push(translateForRequest(event, outcome.hasWebCopy ? 'api.mailTestWebView' : settings.webViewEnabled ? 'api.mailTestWebViewFailed' : 'api.mailTestWebViewOff'))
  }
  return { message: [translateForRequest(event, 'api.mailTestSent', { email: to }), ...notes].join(' ') }
})
