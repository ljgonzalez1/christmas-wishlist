import type { ActionResult } from '#shared/contracts/common'
import { financeSettingsSchema } from '#shared/validation/finance'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { translateForRequest } from '#server/core/i18n/request-translation'
import { requireMember } from '#server/modules/auth/access-guards'
import { changeInitialBudget } from '#server/modules/finance/finance-service'

/** My initial budget (null removes it, unless the admin requires one). */
export default defineApiHandler(async (event): Promise<ActionResult> => {
  const auth = await requireMember(event)
  const body = await readValidatedJson(event, financeSettingsSchema)
  await changeInitialBudget(auth.account.id, body.initialBudget)
  return { message: translateForRequest(event, 'common.savedOk') }
})
