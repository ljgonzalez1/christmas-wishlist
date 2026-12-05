import { linkTokenSchema } from '#shared/validation/auth'
import { defineApiHandler } from '#server/core/http/api-handler'
import { getClientIp } from '#server/core/http/client-info'
import { readValidatedJson } from '#server/core/http/input'
import { translateForRequest } from '#server/core/i18n/request-translation'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { assertSiteOpen } from '#server/modules/auth/access-guards'
import { clearSessionCookies } from '#server/modules/auth/session-cookies'
import { confirmEmailChange, getEmailChangeProgress } from '#server/modules/credentials/email-change-service'
import type { EmailConfirmationResult } from '#shared/contracts/account'

/** One of the two links of an e-mail change; the second one applies it and signs out everywhere. */
export default defineApiHandler(async (event): Promise<EmailConfirmationResult> => {
  await enforceRateLimit(event, { name: 'email-confirm', limit: 10, windowMs: 10 * 60_000 })
  await assertSiteOpen(null)
  const { token } = await readValidatedJson(event, linkTokenSchema)
  await confirmEmailChange(token, getClientIp(event))
  const progress = await getEmailChangeProgress(token)
  if (progress === 'waiting') return { progress, signedOut: false, message: translateForRequest(event, 'api.emailConfirmedOne') }
  clearSessionCookies(event)
  return { progress, signedOut: true, message: translateForRequest(event, 'api.emailChangedDone') }
})
