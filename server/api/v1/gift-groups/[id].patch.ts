import type { ActionResult } from '#shared/contracts/common'
import { groupUpdateSchema } from '#shared/validation/gift'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readRouteUuid, readValidatedJson } from '#server/core/http/input'
import { translateForRequest } from '#server/core/i18n/request-translation'
import { requireMember } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { renameOwnGroup } from '#server/modules/gift-groups/gift-group-service'

/** Renames one of the member's groups of options. */
export default defineApiHandler(async (event): Promise<ActionResult> => {
  const auth = await requireMember(event)
  const { name } = await readValidatedJson(event, groupUpdateSchema)
  await renameOwnGroup(auth.account.id, readRouteUuid(event), name, buildRequestActor(event, auth))
  return { message: translateForRequest(event, 'api.groupRenamed') }
})
