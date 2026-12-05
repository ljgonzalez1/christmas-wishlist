import { TUNING } from '#shared/config/tuning'
import { PWNED_PREFIX_PATTERN } from '#shared/password/pwned'
import { BadRequestError, UpstreamError } from '#server/core/errors/app-errors'

/** Pwned Passwords range API (k-anonymity: only a 5-hex prefix of the SHA-1 leaves this server). */
const PWNED_RANGE_URL = 'https://api.pwnedpasswords.com/range/'
const CACHE_LIFETIME_MS = TUNING.serverModulesPasswordsPwnedRangeClient.CACHE_LIFETIME_MS
const MAX_CACHED_RANGES = TUNING.serverModulesPasswordsPwnedRangeClient.MAX_CACHED_RANGES
const REQUEST_TIMEOUT_MS = TUNING.serverModulesPasswordsPwnedRangeClient.REQUEST_TIMEOUT_MS

const cachedRanges = new Map<string, { fetchedAt: number, body: string }>()

function rememberRange(prefix: string, body: string): void {
  if (cachedRanges.size >= MAX_CACHED_RANGES) {
    const oldest = cachedRanges.keys().next().value
    if (oldest !== undefined) cachedRanges.delete(oldest)
  }
  cachedRanges.set(prefix, { fetchedAt: Date.now(), body })
}

async function downloadRange(prefix: string): Promise<string> {
  try {
    const response = await fetch(`${PWNED_RANGE_URL}${prefix}`, {
      headers: { 'add-padding': 'true', 'user-agent': 'lista-navidena-password-check' },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
    if (!response.ok) throw new Error(`Pwned Passwords answered ${response.status}`)
    return await response.text()
  }
  catch {
    throw new UpstreamError()
  }
}

/** Hash suffixes for a prefix (cached for an hour; the API pads its answers). */
export async function fetchPwnedRange(prefix: string): Promise<string> {
  const normalizedPrefix = prefix.toUpperCase()
  if (!PWNED_PREFIX_PATTERN.test(normalizedPrefix)) throw new BadRequestError()
  const cachedRange = cachedRanges.get(normalizedPrefix)
  if (cachedRange && Date.now() - cachedRange.fetchedAt < CACHE_LIFETIME_MS) return cachedRange.body
  const body = await downloadRange(normalizedPrefix)
  rememberRange(normalizedPrefix, body)
  return body
}
