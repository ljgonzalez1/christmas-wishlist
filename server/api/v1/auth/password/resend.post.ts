import type { ActionResult } from '#shared/contracts/common'
import { ConflictError } from '#server/core/errors/app-errors'
import { defineApiHandler } from '#server/core/http/api-handler'
import { translateForRequest } from '#server/core/i18n/request-translation'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { assertNotImpersonating, requireMember } from '#server/modules/auth/access-guards'
import { resendForcedReset } from '#server/modules/credentials/password-reset-service'

/** When the admin requires a new password, the member may ask for the reset link again (once a minute). */
export default defineApiHandler(async (event): Promise<ActionResult> => {
  await enforceRateLimit(event, { name: 'password-resend', limit: 5, windowMs: 10 * 60_000 })
  const auth = await requireMember(event, { allowPendingPasswordChange: true })
  assertNotImpersonating(auth)
  if (!auth.account.mustChangePassword) throw new ConflictError('errors.invalidState')
  await resendForcedReset(auth.account)
  return { message: translateForRequest(event, 'api.resetResent') }
})
