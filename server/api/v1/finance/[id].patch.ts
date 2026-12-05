import type { FinanceEntry } from '#shared/contracts/spending'
import { financeEntryUpdateSchema } from '#shared/validation/finance'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readRouteUuid, readValidatedJson } from '#server/core/http/input'
import { requireMember } from '#server/modules/auth/access-guards'
import { changeFinanceEntry, getFinanceEntry } from '#server/modules/finance/finance-service'

export default defineApiHandler(async (event): Promise<FinanceEntry> => {
  const auth = await requireMember(event)
  const entryId = readRouteUuid(event)
  await changeFinanceEntry(auth.account.id, entryId, await readValidatedJson(event, financeEntryUpdateSchema))
  return await getFinanceEntry(auth.account.id, entryId)
})
