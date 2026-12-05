import type { ActionResult } from '#shared/contracts/common'
import { defineApiHandler } from '#server/core/http/api-handler'
import { reservationReleaseSchema } from '#shared/validation/gift'
import { readRouteUuid, readValidatedQuery } from '#server/core/http/input'
import { translateForRequest } from '#server/core/i18n/request-translation'
import { requireMember } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { releaseGift } from '#server/modules/reservations/reservation-service'

const RELEASE_MESSAGES = { released: 'api.released', deleted: 'api.releasedWithdrawn', reduced: 'api.releasedSome' } as const

/**
 * Release (?quantity=n gives back some units when allowed; all of them otherwise). Releasing everything cancels that
 * giver's open split invitations and tells their people.
 */
export default defineApiHandler(async (event): Promise<ActionResult> => {
  const auth = await requireMember(event)
  const { quantity } = readValidatedQuery(event, reservationReleaseSchema)
  const outcome = await releaseGift(auth.account.id, readRouteUuid(event), { quantity }, buildRequestActor(event, auth))
  return { message: translateForRequest(event, RELEASE_MESSAGES[outcome]) }
})
