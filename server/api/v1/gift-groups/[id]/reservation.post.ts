import type { ActionResult } from '#shared/contracts/common'
import { groupReservationSchema } from '#shared/validation/gift'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readRouteUuid, readValidatedJson } from '#server/core/http/input'
import { translateForRequest } from '#server/core/i18n/request-translation'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { requireMember } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { reserveGroupOptions } from '#server/modules/gift-groups/group-reservation-service'

/** Choose among a group's options: units of each chosen option, together within what the group has left (atomic). */
export default defineApiHandler(async (event): Promise<ActionResult> => {
  await enforceRateLimit(event, { name: 'reserve', limit: 60, windowMs: 10 * 60_000 })
  const auth = await requireMember(event)
  const { picks } = await readValidatedJson(event, groupReservationSchema)
  await reserveGroupOptions(auth.account.id, readRouteUuid(event), picks, buildRequestActor(event, auth))
  return { message: translateForRequest(event, 'gift.reserved') }
}, { once: true })
