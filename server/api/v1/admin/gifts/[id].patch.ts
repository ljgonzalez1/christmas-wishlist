import type { Gift } from '#shared/contracts/gift'
import { giftUpdateSchema } from '#shared/validation/gift'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readRouteUuid, readValidatedJson } from '#server/core/http/input'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { changeGiftAsAdmin } from '#server/modules/admin-gifts/admin-gift-service'

/**
 * The admin edits any field of a member's gift for them (16.6), whatever the members' rules: givers are told as when
 * the owner changes it, the owner is not, and the audit log keeps it. Answers the gift as its owner sees it.
 */
export default defineApiHandler(async (event): Promise<Gift> => {
  const auth = await requireAdmin(event)
  const giftId = readRouteUuid(event)
  return await changeGiftAsAdmin(giftId, await readValidatedJson(event, giftUpdateSchema), buildRequestActor(event, auth), auth.sessionId)
})
