import type { DailyTotals, FinanceEntry } from '../contracts/spending'

/** The ledger's part of the budget: incomes add to it, the expenses not linked to a gift take from it. */
export interface LedgerTotals {
  income: number
  otherExpenses: number
}

/**
 * The member's one budget (16.6): initial budget + incomes − other expenses; nothing set (null) while there is no
 * initial budget and no entry. What the member spends on Christmas (their shares of reserved gifts plus their extra
 * gifts) is taken from it.
 */
export function combineBudget(initialBudget: number | null, ledger: LedgerTotals): number | null {
  if (initialBudget === null && ledger.income === 0 && ledger.otherExpenses === 0) return null
  return (initialBudget ?? 0) + ledger.income - ledger.otherExpenses
}

/** Incomes and expenses per day (16.6: the chart shows days): the days with entries, the most recent `daysShown`. */
export function totalByDay(entries: readonly Pick<FinanceEntry, 'kind' | 'amount' | 'occurredOn'>[], daysShown: number): DailyTotals[] {
  const days = new Map<string, DailyTotals>()
  for (const entry of entries) {
    const day = entry.occurredOn.slice(0, 10)
    const totals = days.get(day) ?? { day, income: 0, expenses: 0 }
    if (entry.kind === 'income') totals.income += entry.amount
    else totals.expenses += entry.amount
    days.set(day, totals)
  }
  return [...days.values()].sort((left, right) => left.day.localeCompare(right.day)).slice(-daysShown)
}
