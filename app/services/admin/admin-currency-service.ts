import type { CurrencyOverview, CurrencyQuote } from '#shared/contracts/admin'
import type { ActionResult } from '#shared/contracts/common'
import type { CurrencyCode } from '#shared/i18n/currencies'
import type { z } from '#shared/validation/primitives'
import type { currencyChangeSchema } from '#shared/validation/admin-site'
import type { ApiClient } from '../api/api-client'

export type CurrencyChangeRequest = z.input<typeof currencyChangeSchema>

/** Administration → Currency: every amount of the site is converted at once. */
export interface AdminCurrencyService {
  fetchCurrencyOverview(): Promise<CurrencyOverview>
  fetchQuote(currency: CurrencyCode): Promise<CurrencyQuote>
  applyCurrencyChange(request: CurrencyChangeRequest): Promise<ActionResult>
}

export function createAdminCurrencyService(api: ApiClient): AdminCurrencyService {
  return {
    fetchCurrencyOverview: () => api.get<CurrencyOverview>('/admin/currency'),
    fetchQuote: currency => api.post<CurrencyQuote>('/admin/currency/quote', { currency }),
    applyCurrencyChange: request => api.post<ActionResult>('/admin/currency/apply', request),
  }
}
