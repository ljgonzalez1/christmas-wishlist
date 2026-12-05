import type { ItemList } from '#shared/contracts/common'
import type { PendingSplitInvitation } from '#shared/contracts/split'
import { defineApiHandler, preventCaching } from '#server/core/http/api-handler'
import { requireMember } from '#server/modules/auth/access-guards'
import { listPendingInvitations } from '#server/modules/splits/split-view-service'

/** Invitations waiting for my answer (how members without e-mail receive them). */
export default defineApiHandler(async (event): Promise<ItemList<PendingSplitInvitation>> => {
  const auth = await requireMember(event)
  preventCaching(event)
  return { items: await listPendingInvitations(auth.account.id) }
})
