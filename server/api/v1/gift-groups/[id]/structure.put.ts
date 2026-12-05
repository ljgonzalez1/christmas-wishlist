import type { ActionResult } from '#shared/contracts/common'
import { setStructureSchema } from '#shared/validation/gift-sets'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readRouteUuid, readValidatedJson } from '#server/core/http/input'
import { translateForRequest } from '#server/core/i18n/request-translation'
import { requireMember } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { saveOwnSetStructure } from '#server/modules/gift-groups/gift-set-service'

/**
 * How the owner makes a set (16.8.0): its parts with their elements and how many of each choice are given, or the
 * group back to options. While somebody gives it only names and order change.
 */
export default defineApiHandler(async (event): Promise<ActionResult> => {
  const auth = await requireMember(event)
  const input = await readValidatedJson(event, setStructureSchema)
  await saveOwnSetStructure(auth.account.id, readRouteUuid(event), input, buildRequestActor(event, auth))
  return { message: translateForRequest(event, 'common.savedOk') }
})
