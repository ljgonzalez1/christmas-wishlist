import type { ActionResult } from '#shared/contracts/common'
import { groupOrderSchema } from '#shared/validation/gift'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readRouteUuid, readValidatedJson } from '#server/core/http/input'
import { translateForRequest } from '#server/core/i18n/request-translation'
import { requireMember } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { sortOwnGroupOptions } from '#server/modules/gift-groups/gift-group-service'

/** The owner's order of a group's options ({ order: [gift ids] }): whoever gives sees them in that order (16.6.1). */
export default defineApiHandler(async (event): Promise<ActionResult> => {
  const auth = await requireMember(event)
  const { order } = await readValidatedJson(event, groupOrderSchema)
  await sortOwnGroupOptions(auth.account.id, readRouteUuid(event), order, buildRequestActor(event, auth))
  return { message: translateForRequest(event, 'api.optionsOrdered') }
})
