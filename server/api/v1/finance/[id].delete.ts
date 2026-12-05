import type { ActionResult } from '#shared/contracts/common'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readRouteUuid } from '#server/core/http/input'
import { translateForRequest } from '#server/core/i18n/request-translation'
import { requireMember } from '#server/modules/auth/access-guards'
import { removeFinanceEntry } from '#server/modules/finance/finance-service'

export default defineApiHandler(async (event): Promise<ActionResult> => {
  const auth = await requireMember(event)
  await removeFinanceEntry(auth.account.id, readRouteUuid(event))
  return { message: translateForRequest(event, 'common.doneOk') }
})
