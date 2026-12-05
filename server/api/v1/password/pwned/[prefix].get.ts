import { PWNED_PREFIX_PATTERN } from '#shared/password/pwned'
import { NotFoundError } from '#server/core/errors/app-errors'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readRouteParameter } from '#server/core/http/input'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { getPasswordPolicy } from '#server/modules/passwords/password-policy-service'
import { fetchPwnedRange } from '#server/modules/passwords/pwned-range-client'

/**
 * Pwned Passwords proxy with k-anonymity: the browser sends only the first 5 hex characters of the password's
 * SHA-1 and compares the returned suffixes itself. Only while the blocking checks are on.
 */
export default defineApiHandler(async (event): Promise<string> => {
  await enforceRateLimit(event, { name: 'pwned-range', limit: 120, windowMs: 5 * 60_000 })
  if (!(await getPasswordPolicy()).dictionaries) throw new NotFoundError()
  const prefix = readRouteParameter(event, 'prefix', /^[0-9A-Fa-f]{5}$/).toUpperCase()
  if (!PWNED_PREFIX_PATTERN.test(prefix)) throw new NotFoundError()
  const body = await fetchPwnedRange(prefix)
  setResponseHeaders(event, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'private, max-age=3600' })
  return body
})
