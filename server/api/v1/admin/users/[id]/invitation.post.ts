import type { InvitationView } from '#shared/contracts/invitations'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readRouteUuid } from '#server/core/http/input'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { grantInvitation } from '#server/modules/invitations/invitation-service'

/** 16.9.0: the admin allows the member to invite one person. */
export default defineApiHandler(async (event): Promise<InvitationView> => {
  const auth = await requireAdmin(event)
  return await grantInvitation(readRouteUuid(event), { ...buildRequestActor(event, auth), actorId: auth.account.id })
}, { once: true })
