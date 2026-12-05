import { TUNING } from '#shared/config/tuning'
import type { CheckId, CheckResult } from '#shared/password/evaluation-types'
import { countPwnedOccurrences } from '#shared/password/pwned'
import { computeSha1Hex } from '#shared/password/sha1'
import type { SortedDictionary } from '#shared/password/sorted-dictionary'
import { describeError, logger } from '#server/core/logging/logger'
import { loadBuiltInDictionary } from './built-in-dictionary'
import { loadCustomDictionary } from './custom-dictionary-service'
import { fetchPwnedRange } from './pwned-range-client'

const PWNED_ATTEMPTS = TUNING.serverModulesPasswordsPasswordChecks.PWNED_ATTEMPTS
const ERROR_TEXT_MAX_LENGTH = TUNING.serverModulesPasswordsPasswordChecks.ERROR_TEXT_MAX_LENGTH

async function measure(id: CheckId, check: () => Promise<Omit<CheckResult, 'id' | 'elapsedMs'>>): Promise<CheckResult> {
  const startedAt = Date.now()
  try {
    return { id, ...(await check()), elapsedMs: Date.now() - startedAt }
  }
  catch (error) {
    logger.warn('password check failed', { check: id, error: describeError(error) })
    return { id, status: 'error', error: describeError(error).slice(0, ERROR_TEXT_MAX_LENGTH), elapsedMs: Date.now() - startedAt }
  }
}

/** A missing list is skipped ("off") rather than blocking every new password. */
function lookUp(dictionary: SortedDictionary | null, password: string): Omit<CheckResult, 'id' | 'elapsedMs'> {
  if (!dictionary) return { status: 'off' }
  return { status: dictionary.has(password) ? 'hit' : 'clean' }
}

async function fetchRangeWithRetry(prefix: string): Promise<string> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fetchPwnedRange(prefix)
    }
    catch (error) {
      if (attempt >= PWNED_ATTEMPTS) throw error
    }
  }
}

async function checkPwned(password: string): Promise<Omit<CheckResult, 'id' | 'elapsedMs'>> {
  const sha1 = computeSha1Hex(password).toUpperCase()
  const breachCount = countPwnedOccurrences(await fetchRangeWithRetry(sha1.slice(0, 5)), sha1)
  return { status: breachCount > 0 ? 'hit' : 'clean', breachCount }
}

const CHECKS: Record<CheckId, (password: string) => Promise<Omit<CheckResult, 'id' | 'elapsedMs'>>> = {
  dictionary: async password => lookUp(await loadBuiltInDictionary(), password),
  customDictionary: async password => lookUp(await loadCustomDictionary(), password),
  pwned: checkPwned,
}

/** The enabled blocking checks: Pwned Passwords, the most common passwords and the admin's list. */
export async function runBlockingChecks(password: string, checkIds: CheckId[]): Promise<CheckResult[]> {
  return await Promise.all(checkIds.map(checkId => measure(checkId, () => CHECKS[checkId](password))))
}
