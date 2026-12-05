import type { ActionResult } from '#shared/contracts/common'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readRouteUuid } from '#server/core/http/input'
import { translateForRequest } from '#server/core/i18n/request-translation'
import { requireMember } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { removeGift } from '#server/modules/gifts/gift-service'
import { getSiteSettings } from '#server/modules/settings/site-settings-service'
import { canOwnersSeeClaims } from '#shared/domain/claim-privacy'

/** Deletes a free gift; a claimed one is withdrawn. The answer only differs when owners may see claims. */
export default defineApiHandler(async (event): Promise<ActionResult> => {
  const auth = await requireMember(event)
  const removal = await removeGift(auth.account, readRouteUuid(event), buildRequestActor(event, auth))
  const isWithdrawalShown = removal === 'withdrawn' && canOwnersSeeClaims(await getSiteSettings())
  return { message: translateForRequest(event, isWithdrawalShown ? 'api.giftWithdrawn' : 'api.giftDeleted') }
})
