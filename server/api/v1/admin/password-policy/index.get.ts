import type { AdminPasswordPolicyView } from '#shared/contracts/password'
import { defineApiHandler, preventCaching } from '#server/core/http/api-handler'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { getAdminPolicyView } from '#server/modules/passwords/password-policy-views'

/** The policy in force, the .env starting values and both blocking lists. */
export default defineApiHandler(async (event): Promise<AdminPasswordPolicyView> => {
  await requireAdmin(event)
  preventCaching(event)
  return await getAdminPolicyView()
})
