import type { AdminAccountView } from '#shared/contracts/admin'
import { accountCreateSchema } from '#shared/validation/admin-accounts'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { buildViewer } from '#server/modules/auth/auth-context'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { createMemberAccount, getMemberAccountView } from '#server/modules/membership/admin-accounts-service'

/** The admin creates an active member account directly. */
export default defineApiHandler(async (event): Promise<AdminAccountView> => {
  await enforceRateLimit(event, { name: 'admin-create-user', limit: 30, windowMs: 10 * 60_000 })
  const auth = await requireAdmin(event)
  const accountId = crypto.randomUUID()
  await createMemberAccount(accountId, await readValidatedJson(event, accountCreateSchema), auth.account.id, buildRequestActor(event, auth))
  setResponseStatus(event, 201)
  return await getMemberAccountView(accountId, buildViewer(auth))
}, { once: true })
