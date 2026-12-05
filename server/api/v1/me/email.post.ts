import type { ActionResult } from '#shared/contracts/common'
import { emailChangeSchema } from '#shared/validation/auth'
import { ConflictError } from '#server/core/errors/app-errors'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { translateForRequest } from '#server/core/i18n/request-translation'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { assertNotImpersonating, requireMember } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { requestEmailChange } from '#server/modules/credentials/email-change-service'

/** A member with an e-mail changes it: the change waits for confirmation from both addresses. */
export default defineApiHandler(async (event): Promise<ActionResult> => {
  await enforceRateLimit(event, { name: 'email-change', limit: 5, windowMs: 10 * 60_000 })
  const auth = await requireMember(event)
  assertNotImpersonating(auth)
  if (!auth.account.email) throw new ConflictError('errors.invalidState')
  const body = await readValidatedJson(event, emailChangeSchema)
  await requestEmailChange(auth.account, body.newEmail, body.password, buildRequestActor(event, auth))
  return { message: translateForRequest(event, 'api.emailConfirmSent', { email: body.newEmail }) }
})
