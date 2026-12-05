import type { InvitationView } from '#shared/contracts/invitations'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readRouteUuid } from '#server/core/http/input'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { getInvitationView } from '#server/modules/invitations/invitation-service'

/** 16.9.0: where the member's invitation stands. */
export default defineApiHandler(async (event): Promise<InvitationView> => {
  await requireAdmin(event)
  return await getInvitationView(readRouteUuid(event))
})
