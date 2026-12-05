import type { StrengthCategory } from './categories'
import type { EngineId } from './engine-ids'

export type EngineStatus = 'ok' | 'error' | 'timeout' | 'off'

export interface EngineDetail {
  /** The engine's own 0–4 score, when it has one */
  ownScore?: number | null
  /** log10 of the estimated guesses */
  log10Guesses?: number | null
  entropyBits?: number | null
  label?: string | null
  /** The engine found it in its own common-password list */
  common?: boolean
}

export interface EngineResult {
  id: EngineId
  status: EngineStatus
  /** Normalised 0–100 */
  score: number | null
  /** Native metric (log10 guesses, bits, 0–100…) */
  native: number | null
  detail?: EngineDetail
  elapsedMs?: number
  error?: string
}

/** dictionary = built-in 1M list · customDictionary = list uploaded by the admin · pwned = Have I Been Pwned. */
export const CHECK_IDS = ['dictionary', 'customDictionary', 'pwned'] as const
export type CheckId = typeof CHECK_IDS[number]
export type CheckStatus = 'clean' | 'hit' | 'error' | 'unavailable' | 'off'

export interface CheckResult {
  id: CheckId
  status: CheckStatus
  /** Pwned Passwords: times seen in breaches */
  breachCount?: number
  elapsedMs?: number
  error?: string
}

export type PasswordDecision = 'accept' | 'reject' | 'pending'

export interface PasswordEvaluation {
  rulesPassed: boolean
  engines: EngineResult[]
  checks: CheckResult[]
  /** S (0–100); 0 after a dictionary hit; null when no engine produced a score */
  score: number | null
  category: StrengthCategory | null
  /** Every active engine and check answered */
  complete: boolean
  /** The strength alone reaches the minimum (null while incomplete) */
  strengthPassed: boolean | null
  decision: PasswordDecision
  /** Deferred messages explaining a rejection (dictionary hit, below the minimum, incomplete) */
  reasons: string[]
}
