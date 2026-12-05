import type { ActionResult } from '#shared/contracts/common'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readRouteUuid } from '#server/core/http/input'
import { translateForRequest } from '#server/core/i18n/request-translation'
import { requireMember } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { withdrawInvitation } from '#server/modules/splits/split-participation-service'

/** The person who reserved cancels an invitation, or an invitee leaves the gift. */
export default defineApiHandler(async (event): Promise<ActionResult> => {
  const auth = await requireMember(event)
  await withdrawInvitation(auth.account.id, readRouteUuid(event), readRouteUuid(event, 'invitationId'), buildRequestActor(event, auth))
  return { message: translateForRequest(event, 'common.doneOk') }
})
