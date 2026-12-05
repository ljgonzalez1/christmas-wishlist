import type { CredentialChangeResult } from '#shared/contracts/common'
import { passwordResetSchema } from '#shared/validation/auth'
import { defineApiHandler } from '#server/core/http/api-handler'
import { getClientIp } from '#server/core/http/client-info'
import { readValidatedJson } from '#server/core/http/input'
import { translateForRequest } from '#server/core/i18n/request-translation'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { assertSiteOpen } from '#server/modules/auth/access-guards'
import { clearSessionCookies } from '#server/modules/auth/session-cookies'
import { resetPassword } from '#server/modules/credentials/password-reset-service'

/** A new password with the e-mailed link (single use). Signs the member out everywhere. */
export default defineApiHandler(async (event): Promise<CredentialChangeResult> => {
  await enforceRateLimit(event, { name: 'reset', limit: 10, windowMs: 10 * 60_000 })
  await assertSiteOpen(null)
  await resetPassword(await readValidatedJson(event, passwordResetSchema), getClientIp(event))
  clearSessionCookies(event)
  return { signedOut: true, message: translateForRequest(event, 'api.passwordReset') }
})
