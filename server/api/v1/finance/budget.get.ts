import type { BudgetStatus } from '#shared/contracts/spending'
import { describeBudgetStatus } from '#shared/domain/budget-status'
import { defineApiHandler, preventCaching } from '#server/core/http/api-handler'
import { buildViewer } from '#server/modules/auth/auth-context'
import { requireMember } from '#server/modules/auth/access-guards'
import { computeBudgetSummary } from '#server/modules/finance/budget-service'

/** Whether I am within my budget (initial budget ± the finances): the navigation marks it on every page. */
export default defineApiHandler(async (event): Promise<BudgetStatus> => {
  const auth = await requireMember(event)
  preventCaching(event)
  const summary = await computeBudgetSummary(buildViewer(auth), auth.account.initialBudget)
  return describeBudgetStatus(summary.budget, summary.spent)
})
