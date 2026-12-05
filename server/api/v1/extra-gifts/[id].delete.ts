import type { ActionResult } from '#shared/contracts/common'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readRouteUuid } from '#server/core/http/input'
import { translateForRequest } from '#server/core/i18n/request-translation'
import { requireMember } from '#server/modules/auth/access-guards'
import { removeExtraGift } from '#server/modules/extra-gifts/extra-gift-service'

export default defineApiHandler(async (event): Promise<ActionResult> => {
  const auth = await requireMember(event)
  await removeExtraGift(auth.account, readRouteUuid(event))
  return { message: translateForRequest(event, 'common.doneOk') }
})
