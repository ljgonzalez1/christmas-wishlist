import type { AdminAccountView } from '#shared/contracts/admin'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readRouteUuid } from '#server/core/http/input'
import { buildViewer } from '#server/modules/auth/auth-context'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { recordAudit } from '#server/modules/audit/audit-service'
import { getMemberAccountView } from '#server/modules/membership/admin-accounts-service'
import { findMemberAccount } from '#server/modules/membership/membership-lifecycle-service'
import { removeAvatar } from '#server/modules/profile/profile-service'

export default defineApiHandler(async (event): Promise<AdminAccountView> => {
  const auth = await requireAdmin(event)
  const member = await findMemberAccount(readRouteUuid(event))
  await removeAvatar(member)
  await recordAudit(buildRequestActor(event, auth), 'admin_avatar_removed', { type: 'user', id: member.id })
  return await getMemberAccountView(member.id, buildViewer(auth))
})
