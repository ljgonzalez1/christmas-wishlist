import type { CredentialChangeResult } from '#shared/contracts/common'
import { linkTokenSchema } from '#shared/validation/auth'
import { defineApiHandler } from '#server/core/http/api-handler'
import { getClientIp } from '#server/core/http/client-info'
import { readValidatedJson } from '#server/core/http/input'
import { translateForRequest } from '#server/core/i18n/request-translation'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { assertSiteOpen } from '#server/modules/auth/access-guards'
import { clearSessionCookies } from '#server/modules/auth/session-cookies'
import { confirmPasswordChange } from '#server/modules/credentials/password-change-service'

/** Confirms a password change from the e-mailed link (no session needed). Signs out everywhere. */
export default defineApiHandler(async (event): Promise<CredentialChangeResult> => {
  await enforceRateLimit(event, { name: 'password-confirm', limit: 10, windowMs: 10 * 60_000 })
  await assertSiteOpen(null)
  const body = await readValidatedJson(event, linkTokenSchema)
  await confirmPasswordChange(body.token, getClientIp(event))
  clearSessionCookies(event)
  return { signedOut: true, message: translateForRequest(event, 'api.passwordChanged') }
})
