import type { CredentialChangeResult } from '#shared/contracts/common'
import { emailAdditionSchema } from '#shared/validation/auth'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { translateForRequest } from '#server/core/i18n/request-translation'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { assertNotImpersonating, requireMember } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { clearSessionCookies } from '#server/modules/auth/session-cookies'
import { addEmail } from '#server/modules/credentials/email-change-service'

/** A member without e-mail adds one with their password: it applies at once and signs out everywhere. */
export default defineApiHandler(async (event): Promise<CredentialChangeResult> => {
  await enforceRateLimit(event, { name: 'email-set', limit: 5, windowMs: 10 * 60_000 })
  const auth = await requireMember(event, { allowPendingPasswordChange: true })
  assertNotImpersonating(auth)
  const body = await readValidatedJson(event, emailAdditionSchema)
  await addEmail(auth.account, body.email, body.password, buildRequestActor(event, auth))
  clearSessionCookies(event)
  return { signedOut: true, message: translateForRequest(event, 'api.emailChanged', { email: body.email }) }
})
