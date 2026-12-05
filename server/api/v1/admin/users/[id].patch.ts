import type { MemberAccountSaved } from '#shared/contracts/admin'
import { accountUpdateSchema } from '#shared/validation/admin-accounts'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readRouteUuid, readValidatedJson } from '#server/core/http/input'
import { buildViewer } from '#server/modules/auth/auth-context'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { getMemberAccountView, isSignOutCausedBy, updateMemberAccount } from '#server/modules/membership/admin-accounts-service'
import { findMemberAccount } from '#server/modules/membership/membership-lifecycle-service'

/** The admin edits any data of a member but the username. */
export default defineApiHandler(async (event): Promise<MemberAccountSaved> => {
  const auth = await requireAdmin(event)
  const member = await findMemberAccount(readRouteUuid(event))
  const input = await readValidatedJson(event, accountUpdateSchema)
  await updateMemberAccount(member, input, buildRequestActor(event, auth))
  return { user: await getMemberAccountView(member.id, buildViewer(auth)), signedOut: isSignOutCausedBy(member, input) }
})
