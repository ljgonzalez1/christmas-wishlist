import type { InvitationView } from '#shared/contracts/invitations'
import { defineApiHandler } from '#server/core/http/api-handler'
import { requireMember } from '#server/modules/auth/access-guards'
import { getInvitationView } from '#server/modules/invitations/invitation-service'

/** 16.9.0: the member's invitation: none, allowed by the admin, sent, accepted… */
export default defineApiHandler(async (event): Promise<InvitationView> => {
  const auth = await requireMember(event)
  return await getInvitationView(auth.account.id)
})
