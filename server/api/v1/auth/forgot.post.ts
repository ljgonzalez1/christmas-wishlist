import type { ActionResult } from '#shared/contracts/common'
import { forgotPasswordSchema } from '#shared/validation/auth'
import { defineApiHandler } from '#server/core/http/api-handler'
import { getClientIp } from '#server/core/http/client-info'
import { readValidatedJson } from '#server/core/http/input'
import { translateForRequest } from '#server/core/i18n/request-translation'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { assertSiteOpen } from '#server/modules/auth/access-guards'
import { requestPasswordReset } from '#server/modules/credentials/password-reset-service'

/** Always the same answer: it never tells whether the account exists. */
export default defineApiHandler(async (event): Promise<ActionResult> => {
  await enforceRateLimit(event, { name: 'forgot', limit: 5, windowMs: 10 * 60_000 })
  await assertSiteOpen(null)
  const body = await readValidatedJson(event, forgotPasswordSchema)
  await requestPasswordReset(body.login, body.instanceId ?? null, getClientIp(event))
  return { message: translateForRequest(event, 'api.forgotSent') }
})
