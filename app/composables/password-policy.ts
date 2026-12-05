import type { Ref } from 'vue'
import type { PasswordPolicyInfo } from '#shared/contracts/password'
import { createDefaultPasswordPolicy, normalizePasswordPolicy } from '#shared/password/policy'
import { useSiteService } from './services'

const OFFLINE_POLICY: PasswordPolicyInfo = { policy: createDefaultPasswordPolicy(), builtInDictionaryAvailable: false, customDictionaryWords: 0 }

/** The members' password policy in force (cached for the page's life). */
export function usePasswordPolicyInfo(): Ref<PasswordPolicyInfo | null> {
  return useState<PasswordPolicyInfo | null>('ln-password-policy', () => null)
}

export function usePasswordPolicyLoader() {
  const policyInfo = usePasswordPolicyInfo()
  const siteService = useSiteService()

  /** `force` re-reads it (e.g. after the admin saved changes). Offline: the defaults (the server still decides). */
  async function loadPasswordPolicy(force = false): Promise<void> {
    if (policyInfo.value && !force) return
    try {
      const loaded = await siteService.fetchPasswordPolicy()
      policyInfo.value = { ...loaded, policy: normalizePasswordPolicy(loaded.policy, createDefaultPasswordPolicy()) }
    }
    catch {
      policyInfo.value ??= OFFLINE_POLICY
    }
  }

  return { policyInfo, loadPasswordPolicy }
}
