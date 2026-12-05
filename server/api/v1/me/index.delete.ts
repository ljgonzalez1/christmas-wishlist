import type { ActionResult } from '#shared/contracts/common'
import { accountDeletionSchema } from '#shared/validation/auth'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { translateForRequest } from '#server/core/i18n/request-translation'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { assertNotImpersonating, requireMember } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { clearSessionCookies } from '#server/modules/auth/session-cookies'
import { deleteOwnAccount } from '#server/modules/membership/self-deletion-service'

/** A member deletes their own account (password + the confirmation word). */
export default defineApiHandler(async (event): Promise<ActionResult> => {
  await enforceRateLimit(event, { name: 'self-delete', limit: 5, windowMs: 10 * 60_000 })
  const auth = await requireMember(event)
  assertNotImpersonating(auth)
  const body = await readValidatedJson(event, accountDeletionSchema)
  await deleteOwnAccount(auth.account, body.password, body.confirm, buildRequestActor(event, auth))
  clearSessionCookies(event)
  return { message: translateForRequest(event, 'api.accountDeleted') }
})
