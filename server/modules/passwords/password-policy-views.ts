import type { AdminPasswordPolicyView, PasswordPolicyInfo } from '#shared/contracts/password'
import { getBuiltInDictionaryFile, getBuiltInDictionaryStatus } from './built-in-dictionary'
import { getCustomDictionaryStatus } from './custom-dictionary-service'
import { getDefaultPasswordPolicy, getPasswordPolicy, isPasswordPolicyStored } from './password-policy-service'

/** The policy in force, for the sign-up page (nothing secret: the server decides again on submit). */
export async function getPublicPolicyInfo(): Promise<PasswordPolicyInfo> {
  const [policy, custom] = await Promise.all([getPasswordPolicy(), getCustomDictionaryStatus()])
  return { policy, builtInDictionaryAvailable: getBuiltInDictionaryFile().available, customDictionaryWords: custom.words }
}

export async function getAdminPolicyView(): Promise<AdminPasswordPolicyView> {
  const [policy, stored, builtInDictionary, customDictionary] = await Promise.all([
    getPasswordPolicy(), isPasswordPolicyStored(), getBuiltInDictionaryStatus(), getCustomDictionaryStatus(),
  ])
  return { policy, envDefaults: getDefaultPasswordPolicy(), stored, builtInDictionary, customDictionary }
}
