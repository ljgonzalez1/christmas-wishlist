import type { AdminPasswordPolicyView } from '#shared/contracts/password'
import { normalizePasswordPolicy } from '#shared/password/policy'
import { passwordPolicySchema } from '#shared/validation/password-policy'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedPatch } from '#server/core/http/input'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { recordAudit } from '#server/modules/audit/audit-service'
import { getCustomDictionaryStatus } from '#server/modules/passwords/custom-dictionary-service'
import { getPasswordPolicy, savePasswordPolicy } from '#server/modules/passwords/password-policy-service'
import { getAdminPolicyView } from '#server/modules/passwords/password-policy-views'

/**
 * Changes part of the members' password policy: only the fields sent change (deep merge onto the policy in force),
 * then the whole result is validated, contradictions included. The custom list cannot be on without an upload.
 */
export default defineApiHandler(async (event): Promise<AdminPasswordPolicyView> => {
  const auth = await requireAdmin(event)
  const hasCustomList = (await getCustomDictionaryStatus()).words > 0
  const policy = await readValidatedPatch(event, await getPasswordPolicy(), (changes, current) => {
    const merged = normalizePasswordPolicy(changes, current)
    return hasCustomList ? merged : { ...merged, dictionaries: { ...merged.dictionaries, custom: false } }
  }, passwordPolicySchema)
  await savePasswordPolicy(policy)
  await recordAudit(buildRequestActor(event, auth), 'password_policy_updated', { type: 'settings', id: 'password_policy' }, {
    strength: policy.strength.enabled, dictionaries: policy.dictionaries.enabled, minCategory: policy.strength.minCategory,
  })
  return await getAdminPolicyView()
})
