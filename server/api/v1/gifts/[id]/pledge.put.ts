import type { Gift } from '#shared/contracts/gift'
import { moneyPledgeSchema } from '#shared/validation/gift'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readRouteUuid, readValidatedJson } from '#server/core/http/input'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { buildViewer } from '#server/modules/auth/auth-context'
import { requireMember } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { getGiftForViewer } from '#server/modules/gifts/gift-queries'
import { commitPledge } from '#server/modules/money/money-pledge-service'

/** Give part or all of a money gift, or change the amount given (only the viewer's own pledge). */
export default defineApiHandler(async (event): Promise<Gift> => {
  await enforceRateLimit(event, { name: 'pledge', limit: 60, windowMs: 10 * 60_000 })
  const auth = await requireMember(event)
  const giftId = readRouteUuid(event)
  await commitPledge(auth.account.id, giftId, await readValidatedJson(event, moneyPledgeSchema), buildRequestActor(event, auth))
  return await getGiftForViewer(buildViewer(auth), giftId)
})
