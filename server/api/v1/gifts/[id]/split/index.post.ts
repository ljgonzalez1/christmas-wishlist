import type { Gift } from '#shared/contracts/gift'
import { splitInvitationSchema } from '#shared/validation/split'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readRouteUuid, readValidatedJson } from '#server/core/http/input'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { buildViewer } from '#server/modules/auth/auth-context'
import { requireMember } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { getGiftForViewer } from '#server/modules/gifts/gift-queries'
import { inviteToSplit } from '#server/modules/splits/split-invitation-service'

/** Invite people to share a gift I reserved. */
export default defineApiHandler(async (event): Promise<Gift> => {
  await enforceRateLimit(event, { name: 'split-invite', limit: 20, windowMs: 10 * 60_000 })
  const auth = await requireMember(event)
  const giftId = readRouteUuid(event)
  await inviteToSplit(auth.account, giftId, await readValidatedJson(event, splitInvitationSchema), buildRequestActor(event, auth))
  return await getGiftForViewer(buildViewer(auth), giftId)
}, { once: true })
