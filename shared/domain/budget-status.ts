import type { BudgetState, BudgetStatus } from '../contracts/spending'

/** From this share of the budget on, the member is warned that little is left. */
export const BUDGET_NEAR_RATIO = 0.9

function judgeBudget(budget: number | null, spent: number): BudgetState {
  if (budget === null) return 'none'
  // Nothing (or a debt) to spend (16.6: the budget may be 0 or negative): over as soon as something is spent
  if (budget <= 0) return spent > 0 ? 'over' : 'none'
  if (spent > budget) return 'over'
  return spent >= budget * BUDGET_NEAR_RATIO ? 'near' : 'ok'
}

/** Whether the member is within the budget, about to use it up or over it (shown on every page). */
export function describeBudgetStatus(budget: number | null, spent: number): BudgetStatus {
  const state = judgeBudget(budget, spent)
  if (state === 'none' || budget === null) return { state: 'none', budget: null, spent, remaining: null, usedPercent: 0 }
  const usedPercent = budget > 0 ? Math.round((spent / budget) * 100) : 100
  return { state, budget, spent, remaining: budget - spent, usedPercent }
}
