import { TUNING } from '../config/tuning'
/**
 * Pwned Passwords with k-anonymity: only the first 5 hex characters of the SHA-1 leave the device (through this
 * site's own proxy); the match against the returned suffixes happens locally.
 */
export const PWNED_PREFIX_PATTERN = /^[0-9A-F]{5}$/
export const PWNED_PREFIX_LENGTH = TUNING.sharedPasswordPwned.PWNED_PREFIX_LENGTH

/** Times the hash appears in a range response ("SUFFIX:COUNT" lines; padding lines count 0). */
export function countPwnedOccurrences(rangeBody: string, sha1Hex: string): number {
  const suffix = sha1Hex.slice(PWNED_PREFIX_LENGTH).toUpperCase()
  for (const line of rangeBody.split('\n')) {
    const [lineSuffix, count] = line.trim().split(':')
    if (lineSuffix?.toUpperCase() !== suffix) continue
    const occurrences = Number(count)
    return Number.isFinite(occurrences) ? occurrences : 1
  }
  return 0
}
