import type { AdminPasswordPolicyView } from '#shared/contracts/password'
import { defineApiHandler } from '#server/core/http/api-handler'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { recordAudit } from '#server/modules/audit/audit-service'
import { resetPasswordPolicy } from '#server/modules/passwords/password-policy-service'
import { getAdminPolicyView } from '#server/modules/passwords/password-policy-views'

/** Forgets the saved policy: the .env values apply again. */
export default defineApiHandler(async (event): Promise<AdminPasswordPolicyView> => {
  const auth = await requireAdmin(event)
  await resetPasswordPolicy()
  await recordAudit(buildRequestActor(event, auth), 'password_policy_reset', { type: 'settings', id: 'password_policy' })
  return await getAdminPolicyView()
})
