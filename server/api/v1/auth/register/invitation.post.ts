import type { InvitationTicket } from '#shared/contracts/invitations'
import { invitationAcceptSchema } from '#shared/validation/invitations'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { assertSiteOpen } from '#server/modules/auth/access-guards'
import { openInvitation } from '#server/modules/invitations/invitation-service'

/** 16.9.0: the invitation link was opened (its token comes in the body, never in an address): the sign-up continues. */
export default defineApiHandler(async (event): Promise<InvitationTicket> => {
  await enforceRateLimit(event, { name: 'register-invitation', limit: 20, windowMs: 10 * 60_000 })
  await assertSiteOpen(null)
  return await openInvitation((await readValidatedJson(event, invitationAcceptSchema)).token)
})
