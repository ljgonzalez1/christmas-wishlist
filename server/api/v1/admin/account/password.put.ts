import { adminPasswordSchema } from '#shared/validation/admin-accounts'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { translateDeferredForRequest, translateForRequest } from '#server/core/i18n/request-translation'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { clearSessionCookies } from '#server/modules/auth/session-cookies'
import { describePasswordOwner } from '#server/modules/credentials/password-input'
import { changeAdminPassword } from '#server/modules/credentials/password-change-service'
import { listAdminPasswordWarnings } from '#server/modules/passwords/password-validator'
import type { AdminPasswordChanged } from '#shared/contracts/admin'

export default defineApiHandler(async (event): Promise<AdminPasswordChanged> => {
  await enforceRateLimit(event, { name: 'admin-password', limit: 5, windowMs: 10 * 60_000 })
  const auth = await requireAdmin(event)
  const body = await readValidatedJson(event, adminPasswordSchema)
  const warnings = await listAdminPasswordWarnings(body.password, describePasswordOwner(auth.account))
  await changeAdminPassword(auth.account, body, buildRequestActor(event, auth))
  clearSessionCookies(event)
  return {
    signedOut: true,
    message: translateForRequest(event, 'auth.signedOutEverywhere'),
    warnings: warnings.map(warning => translateDeferredForRequest(event, warning)),
  }
})
