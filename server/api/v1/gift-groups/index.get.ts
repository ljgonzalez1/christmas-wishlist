import type { GiftGroupSummary } from '#shared/contracts/gift'
import type { ItemList } from '#shared/contracts/common'
import { defineApiHandler } from '#server/core/http/api-handler'
import { requireMember } from '#server/modules/auth/access-guards'
import { listOwnGroups } from '#server/modules/gift-groups/gift-group-service'

/** The member's own groups of options (to add a new option to one of them). */
export default defineApiHandler(async (event): Promise<ItemList<GiftGroupSummary>> => {
  const auth = await requireMember(event)
  return { items: await listOwnGroups(auth.account.id) }
})
