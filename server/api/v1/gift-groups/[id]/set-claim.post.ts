import type { ActionResult } from '#shared/contracts/common'
import { setClaimSchema } from '#shared/validation/gift-sets'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readRouteUuid, readValidatedJson } from '#server/core/http/input'
import { translateForRequest } from '#server/core/i18n/request-translation'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { requireMember } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { claimSet } from '#server/modules/gift-groups/set-claim-service'

/** Give a set (16.8.0): how many whole sets and the elements chosen in each choice (the rest is always included). */
export default defineApiHandler(async (event): Promise<ActionResult> => {
  await enforceRateLimit(event, { name: 'reserve', limit: 60, windowMs: 10 * 60_000 })
  const auth = await requireMember(event)
  const input = await readValidatedJson(event, setClaimSchema)
  await claimSet(auth.account.id, readRouteUuid(event), input, buildRequestActor(event, auth))
  return { message: translateForRequest(event, 'gift.reserved') }
}, { once: true })
