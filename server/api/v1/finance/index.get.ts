import type { FinanceSummary } from '#shared/contracts/spending'
import { defineApiHandler, preventCaching } from '#server/core/http/api-handler'
import { buildViewer } from '#server/modules/auth/auth-context'
import { requireMember } from '#server/modules/auth/access-guards'
import { getFinanceSummary } from '#server/modules/finance/finance-service'

export default defineApiHandler(async (event): Promise<FinanceSummary> => {
  const auth = await requireMember(event)
  preventCaching(event)
  return await getFinanceSummary(auth.account, buildViewer(auth))
})
