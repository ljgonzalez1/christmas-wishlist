import type { InvitationView } from '#shared/contracts/invitations'
import { invitationSendSchema } from '#shared/validation/invitations'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { requireMember } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { sendInvitation } from '#server/modules/invitations/invitation-service'

/** 16.9.0: the member's one invitation e-mail (only with the admin's permission). */
export default defineApiHandler(async (event): Promise<InvitationView> => {
  await enforceRateLimit(event, { name: 'invitation-send', limit: 5, windowMs: 60 * 60_000 })
  const auth = await requireMember(event)
  const input = await readValidatedJson(event, invitationSendSchema)
  return await sendInvitation(auth.account, input.email, buildRequestActor(event, auth))
}, { once: true })
