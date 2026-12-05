import type { MoneyGivingRow } from '#shared/contracts/admin'
import type { ItemList } from '#shared/contracts/common'
import { defineApiHandler, preventCaching } from '#server/core/http/api-handler'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { listMoneyGiving } from '#server/modules/gifts/money-report'

/** Who gives whose money or gift card and how much. */
export default defineApiHandler(async (event): Promise<ItemList<MoneyGivingRow>> => {
  await requireAdmin(event)
  preventCaching(event)
  return { items: await listMoneyGiving() }
})
