import type { PasswordEvaluation } from '../password/evaluation-types'
import type { PasswordPolicy } from '../password/policy'

export interface DictionaryStatus {
  available: boolean
  words: number
  bytes: number
}

/** The policy in force (public: the sign-up page needs it). */
export interface PasswordPolicyInfo {
  policy: PasswordPolicy
  builtInDictionaryAvailable: boolean
  customDictionaryWords: number
}

/** Administration → Passwords. */
export interface AdminPasswordPolicyView {
  policy: PasswordPolicy
  envDefaults: PasswordPolicy
  /** false = the .env values are in use */
  stored: boolean
  builtInDictionary: DictionaryStatus
  customDictionary: CustomDictionaryStatus
}

export interface CustomDictionaryStatus extends DictionaryStatus {
  fileName: string | null
  uploadedAt: string | null
}

/** The admin's tester: the server's evaluation with every reason already translated. */
export interface PasswordTestResult {
  evaluation: PasswordEvaluation
}
