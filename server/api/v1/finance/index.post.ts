import type { FinanceEntry } from '#shared/contracts/spending'
import { financeEntryCreateSchema } from '#shared/validation/finance'
import { defineApiHandler } from '#server/core/http/api-handler'
import { createOnce, deriveCreatedId } from '#server/core/http/created-once'
import { readValidatedJson } from '#server/core/http/input'
import { requireMember } from '#server/modules/auth/access-guards'
import { addFinanceEntry, getFinanceEntry } from '#server/modules/finance/finance-service'

export default defineApiHandler(async (event): Promise<FinanceEntry> => {
  const auth = await requireMember(event)
  const entryId = deriveCreatedId(event, auth.account.id, 'finance.create')
  const input = await readValidatedJson(event, financeEntryCreateSchema)
  const entry = await createOnce(() => getFinanceEntry(auth.account.id, entryId), () => addFinanceEntry(auth.account.id, entryId, input))
  setResponseStatus(event, 201)
  return entry
}, { once: true })
