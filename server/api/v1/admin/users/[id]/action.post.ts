import type { MemberActionResult } from '#shared/contracts/admin'
import { accountActionSchema } from '#shared/validation/admin-accounts'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readRouteUuid, readValidatedJson } from '#server/core/http/input'
import { buildViewer } from '#server/modules/auth/auth-context'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { getMemberAccountView } from '#server/modules/membership/admin-accounts-service'
import { findMemberAccount } from '#server/modules/membership/membership-lifecycle-service'
import { applyMemberAction } from '#server/modules/membership/member-actions-service'

/** Approve, reject, block, unblock, send a reset link, require a new password, or sign out everywhere. */
export default defineApiHandler(async (event): Promise<MemberActionResult> => {
  const auth = await requireAdmin(event)
  const member = await findMemberAccount(readRouteUuid(event))
  const body = await readValidatedJson(event, accountActionSchema)
  await applyMemberAction(member, body.action, body.reason ?? null, buildRequestActor(event, auth))
  return { user: body.action === 'reject' ? null : await getMemberAccountView(member.id, buildViewer(auth)) }
})
