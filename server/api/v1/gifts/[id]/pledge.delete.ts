import type { ActionResult } from '#shared/contracts/common'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readRouteUuid } from '#server/core/http/input'
import { translateForRequest } from '#server/core/i18n/request-translation'
import { requireMember } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { releasePledge } from '#server/modules/money/money-pledge-service'

/** Take back the viewer's own part of a money gift; everybody else's stays as it was. */
export default defineApiHandler(async (event): Promise<ActionResult> => {
  const auth = await requireMember(event)
  const outcome = await releasePledge(auth.account.id, readRouteUuid(event), buildRequestActor(event, auth))
  return { message: translateForRequest(event, outcome === 'deleted' ? 'api.releasedWithdrawn' : 'api.pledgeReleased') }
})
