import { recommendationsSeenSchema } from '#shared/validation/gift'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readRouteUuid, readValidatedJson } from '#server/core/http/input'
import { requireMember } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { markRecommendationsSeen } from '#server/modules/gifts/gift-recommendations-service'

/** 16.9.0: the owner kept a gift without some recommended fields (told once per gift; recorded in the activity log). */
export default defineApiHandler(async (event): Promise<{ ok: true }> => {
  const auth = await requireMember(event)
  const input = await readValidatedJson(event, recommendationsSeenSchema)
  await markRecommendationsSeen(auth.account.id, readRouteUuid(event), input.fields, buildRequestActor(event, auth))
  return { ok: true }
})
