import type { ActionResult } from '#shared/contracts/common'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readRouteUuid } from '#server/core/http/input'
import { translateForRequest } from '#server/core/i18n/request-translation'
import { requireMember } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { releaseGroup } from '#server/modules/gift-groups/group-reservation-service'

/** Give back everything the member holds of a group of options (their splits are cancelled, their people told). */
export default defineApiHandler(async (event): Promise<ActionResult> => {
  const auth = await requireMember(event)
  await releaseGroup(auth.account.id, readRouteUuid(event), buildRequestActor(event, auth))
  return { message: translateForRequest(event, 'api.released') }
})
