import type { CredentialChangeResult } from '#shared/contracts/common'
import { passwordChangeSchema } from '#shared/validation/auth'
import { ForbiddenError } from '#server/core/errors/app-errors'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { translateForRequest } from '#server/core/i18n/request-translation'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { assertNotImpersonating, requireMember } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { clearSessionCookies } from '#server/modules/auth/session-cookies'
import { changePasswordDirectly, requestPasswordChange } from '#server/modules/credentials/password-change-service'

/**
 * A member changes their password: with an e-mail it waits for the confirmation link; without one (accounts the
 * admin created) it applies at once and signs out everywhere.
 */
export default defineApiHandler(async (event): Promise<CredentialChangeResult> => {
  await enforceRateLimit(event, { name: 'password-change', limit: 5, windowMs: 10 * 60_000 })
  const auth = await requireMember(event, { allowPendingPasswordChange: true })
  assertNotImpersonating(auth)
  if (auth.account.email && auth.account.mustChangePassword) throw new ForbiddenError('errors.mustChangePassword', { mustChangePassword: true })
  const body = await readValidatedJson(event, passwordChangeSchema)
  const actor = buildRequestActor(event, auth)
  if (auth.account.email) {
    await requestPasswordChange(auth.account, body, actor)
    return { signedOut: false, message: translateForRequest(event, 'api.passwordConfirmSent', { email: auth.account.email }) }
  }
  await changePasswordDirectly(auth.account, body, actor)
  clearSessionCookies(event)
  return { signedOut: true, message: translateForRequest(event, 'api.passwordChanged') }
})
