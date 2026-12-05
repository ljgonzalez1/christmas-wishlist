import type { SplitAnswerResult } from '#shared/contracts/gift'
import { splitAppResponseSchema } from '#shared/validation/split'
import { defineApiHandler } from '#server/core/http/api-handler'
import { getClientIp } from '#server/core/http/client-info'
import { readRouteUuid, readValidatedJson } from '#server/core/http/input'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { buildViewer } from '#server/modules/auth/auth-context'
import { requireMember } from '#server/modules/auth/access-guards'
import { getGiftForViewer } from '#server/modules/gifts/gift-queries'
import { answerInvitation } from '#server/modules/splits/split-response-service'
import { getInvitationView } from '#server/modules/splits/split-view-service'

/** Answer an invitation from the app; once accepted the gift appears among my reservations. */
export default defineApiHandler(async (event): Promise<SplitAnswerResult> => {
  await enforceRateLimit(event, { name: 'split-respond-app', limit: 20, windowMs: 10 * 60_000 })
  const auth = await requireMember(event)
  const locator = { invitationId: readRouteUuid(event, 'invitationId'), userId: auth.account.id }
  const body = await readValidatedJson(event, splitAppResponseSchema)
  const { giftId } = await getInvitationView(locator)
  await answerInvitation(locator, { action: body.action, shareBasisPoints: body.shareBasisPoints ?? null }, getClientIp(event))
  return { gift: body.action === 'accept' ? await getGiftForViewer(buildViewer(auth), giftId) : null }
})
