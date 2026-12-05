import type { ImpersonationStart } from '#shared/contracts/account'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readRouteUuid } from '#server/core/http/input'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { requireAdmin, requireAuthentication } from '#server/modules/auth/access-guards'
import { startImpersonation } from '#server/modules/auth/impersonation-service'
import { createBearerToken, wantsBearerToken } from '#server/modules/auth/session-queries'

/** The admin acts as a member for at most one hour (its own session is kept to come back to). */
export default defineApiHandler(async (event): Promise<ImpersonationStart> => {
  await enforceRateLimit(event, { name: 'impersonate', limit: 20, windowMs: 10 * 60_000 })
  const admin = await requireAdmin(event)
  await startImpersonation(event, admin, readRouteUuid(event))
  const impersonation = await requireAuthentication(event, { allowPendingPasswordChange: true })
  return { bearer: wantsBearerToken(event) ? await createBearerToken(impersonation) : null }
})
