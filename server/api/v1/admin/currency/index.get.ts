import type { CurrencyOverview } from '#shared/contracts/admin'
import { defineApiHandler, preventCaching } from '#server/core/http/api-handler'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { getCurrencyOverview } from '#server/modules/currency/currency-service'

export default defineApiHandler(async (event): Promise<CurrencyOverview> => {
  await requireAdmin(event)
  preventCaching(event)
  return await getCurrencyOverview()
})
