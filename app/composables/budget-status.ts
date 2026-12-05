import type { BudgetStatus } from '#shared/contracts/spending'
import { useGiftListVersion } from './gift-dialogs'
import { useI18n } from './i18n'
import { useFinanceService } from './services'
import { useSession } from './session'

const BUDGET_STATUS_KEY = 'ln-budget-status'

export type BudgetMarkerTone = 'ok' | 'warn' | 'bad'

/** What the navigation shows next to "Reservations" while the member has a budget. */
export interface BudgetMarker {
  tone: BudgetMarkerTone
  label: string
}

/**
 * Loads the budget status for the members' layout (rendered on the server, so the marker is in the first paint and
 * hydrates without differences). It reloads when gifts change; a failed reload keeps the last known status.
 */
export function useBudgetStatusLoader() {
  const financeService = useFinanceService()
  const { isMember, account } = useSession()
  const { version } = useGiftListVersion()
  const { data: previous } = useNuxtData<BudgetStatus | null>(BUDGET_STATUS_KEY)
  return useAsyncData<BudgetStatus | null>(BUDGET_STATUS_KEY, async () => {
    if (!isMember.value) return null
    try {
      return await financeService.fetchBudgetStatus()
    }
    catch {
      return previous.value ?? null
    }
  }, { default: () => null, watch: [version, () => account.value?.id] })
}

/** Reloads the marker after something that changes the spend or the budget (not a gift list). */
export function refreshBudgetStatus(): Promise<void> {
  return refreshNuxtData(BUDGET_STATUS_KEY)
}

/** The marker (or null when there is no budget). */
export function useBudgetMarker() {
  const { translate, formatMoney } = useI18n()
  const { data: status } = useNuxtData<BudgetStatus | null>(BUDGET_STATUS_KEY)
  return computed<BudgetMarker | null>(() => {
    const current = status.value
    if (!current || current.state === 'none' || current.remaining === null) return null
    if (current.state === 'over') return { tone: 'bad', label: translate('budget.markerOver', { amount: formatMoney(-current.remaining) }) }
    const values = { amount: formatMoney(current.remaining), pct: current.usedPercent }
    return current.state === 'near'
      ? { tone: 'warn', label: translate('budget.markerNear', values) }
      : { tone: 'ok', label: translate('budget.markerOk', values) }
  })
}
