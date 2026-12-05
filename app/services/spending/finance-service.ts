import type { ActionResult } from '#shared/contracts/common'
import type { BudgetStatus, FinanceEntry, FinanceSummary } from '#shared/contracts/spending'
import type { z } from '#shared/validation/primitives'
import type { financeEntryCreateSchema, financeEntryUpdateSchema } from '#shared/validation/finance'
import type { ApiClient } from '../api/api-client'

export type FinanceEntryCreateRequest = z.input<typeof financeEntryCreateSchema>
export type FinanceEntryUpdateRequest = z.input<typeof financeEntryUpdateSchema>

/** Personal finances: a simple ledger plus the Christmas spend. */
export interface FinanceService {
  fetchFinanceSummary(): Promise<FinanceSummary>
  /** Within budget, close to it or over it (the navigation marker) */
  fetchBudgetStatus(): Promise<BudgetStatus>
  createFinanceEntry(request: FinanceEntryCreateRequest): Promise<FinanceEntry>
  updateFinanceEntry(entryId: string, request: FinanceEntryUpdateRequest): Promise<FinanceEntry>
  deleteFinanceEntry(entryId: string): Promise<ActionResult>
  /** The initial budget (16.6; null removes it unless the admin requires one) */
  updateInitialBudget(initialBudget: number | null): Promise<ActionResult>
}

function buildEntryPath(entryId: string): string {
  return `/finance/${encodeURIComponent(entryId)}`
}

export function createFinanceService(api: ApiClient): FinanceService {
  return {
    fetchFinanceSummary: () => api.get<FinanceSummary>('/finance'),
    fetchBudgetStatus: () => api.get<BudgetStatus>('/finance/budget'),
    createFinanceEntry: request => api.post<FinanceEntry>('/finance', request),
    updateFinanceEntry: (entryId, request) => api.patch<FinanceEntry>(buildEntryPath(entryId), request),
    deleteFinanceEntry: entryId => api.delete<ActionResult>(buildEntryPath(entryId)),
    updateInitialBudget: initialBudget => api.put<ActionResult>('/finance/settings', { initialBudget }),
  }
}
