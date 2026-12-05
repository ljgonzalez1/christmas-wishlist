import type { ActionResult } from '#shared/contracts/common'
import { mailTestSchema } from '#shared/validation/admin-site'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { resolveRequestLocale } from '#server/core/i18n/request-locale'
import { translateForRequest } from '#server/core/i18n/request-translation'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { buildAddressRecipient } from '#server/modules/mail/mail-recipients'
import { sendMailOrFail } from '#server/modules/mail/mail-sender'
import { buildTestMail } from '#server/modules/mail/messages/system-mails'
import { requireSetupAccess } from '#server/modules/setup/setup-guard'

/** Sends a test e-mail with the saved settings and says what the server answered when it fails. */
export default defineApiHandler(async (event): Promise<ActionResult> => {
  await requireSetupAccess(event)
  await enforceRateLimit(event, { name: 'setup-mail-test', limit: 10, windowMs: 10 * 60_000 })
  const { to } = await readValidatedJson(event, mailTestSchema)
  await sendMailOrFail(buildTestMail(buildAddressRecipient(to, to, resolveRequestLocale(event))), { ignoreDisabledTemplate: true, revealError: true })
  return { message: translateForRequest(event, 'api.mailTestSent', { email: to }) }
})
