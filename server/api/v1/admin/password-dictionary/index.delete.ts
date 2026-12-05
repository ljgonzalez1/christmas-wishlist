import type { AdminPasswordPolicyView } from '#shared/contracts/password'
import { defineApiHandler } from '#server/core/http/api-handler'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { recordAudit } from '#server/modules/audit/audit-service'
import { removeCustomDictionary } from '#server/modules/passwords/custom-dictionary-service'
import { getAdminPolicyView } from '#server/modules/passwords/password-policy-views'

export default defineApiHandler(async (event): Promise<AdminPasswordPolicyView> => {
  const auth = await requireAdmin(event)
  await removeCustomDictionary()
  await recordAudit(buildRequestActor(event, auth), 'password_dictionary_removed', { type: 'settings', id: 'password_dictionary' })
  return await getAdminPolicyView()
})
