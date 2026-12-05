import type { CurrencyQuote } from '#shared/contracts/admin'
import { currencyQuoteSchema } from '#shared/validation/admin-site'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { quoteCurrencyChange } from '#server/modules/currency/currency-service'

/** The current rate from free public APIs (needs Internet; otherwise the admin types it). */
export default defineApiHandler(async (event): Promise<CurrencyQuote> => {
  await enforceRateLimit(event, { name: 'currency-quote', limit: 20, windowMs: 10 * 60_000 })
  await requireAdmin(event)
  return await quoteCurrencyChange((await readValidatedJson(event, currencyQuoteSchema)).currency)
})
