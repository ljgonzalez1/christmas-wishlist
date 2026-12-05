import type { ExtraGiftStatus } from '../constants/statuses'

/** A gift for someone outside the lists (or not on them), tracked privately. */
export interface ExtraGift {
  id: string
  /** The person's name (a member's current name when the gift is for a member) */
  recipient: string
  /** The member it is for; null for somebody outside the app */
  recipientPublicId: string | null
  name: string
  price: number
  url: string | null
  store: string | null
  notes: string | null
  photoUrl: string | null
  status: ExtraGiftStatus
  createdAt: string
  updatedAt: string
}

/** What the viewer spends on one person (reserved shares + extra gifts). */
export interface SpendByPerson {
  key: string
  name: string
  /** Family member's public id; null for people outside the family */
  publicId: string | null
  reserved: number
  extras: number
  total: number
  count: number
}

export interface SpendByStage {
  planned: number
  purchased: number
  wrapped: number
  delivered: number
}

/**
 * The member's one budget (16.6): the initial budget plus incomes minus the other expenses of the finances (those not
 * linked to a gift); the Christmas spend is taken from it. null = nothing set yet (no initial budget nor entries).
 */
export interface BudgetSummary {
  budget: number | null
  /** As the member set it in the finances (null = not set) */
  initialBudget: number | null
  /** Incomes of the finances (they add to the budget) */
  income: number
  /** Expenses of the finances not linked to a gift (shipping, unexpected costs…: they take from the budget) */
  otherExpenses: number
  reservedTotal: number
  extrasTotal: number
  spent: number
  /** budget − spent; negative when over budget */
  remaining: number | null
  byPerson: SpendByPerson[]
  byStage: SpendByStage
}

/** none = no budget set; near = most of it is used; over = spent more than the budget */
export type BudgetState = 'none' | 'ok' | 'near' | 'over'

/** The light version of the budget that the navigation shows on every page. */
export interface BudgetStatus {
  state: BudgetState
  budget: number | null
  spent: number
  remaining: number | null
  /** Share of the budget already spent (0 when there is no budget; it can pass 100) */
  usedPercent: number
}

export type FinanceEntryKind = 'income' | 'expense'

export interface FinanceEntry {
  id: string
  kind: FinanceEntryKind
  amount: number
  category: string | null
  note: string | null
  occurredOn: string
  giftId: string | null
  extraGiftId: string | null
  createdAt: string
}

/** Incomes and expenses of one day (16.6: the chart shows days) */
export interface DailyTotals {
  /** YYYY-MM-DD */
  day: string
  income: number
  expenses: number
}

export interface CategoryTotal {
  category: string
  total: number
}

/** Personal finances: a simple ledger plus the Christmas spend. The balance may be negative. */
export interface FinanceSummary {
  /** The member's initial budget (null = not set yet) */
  initialBudget: number | null
  /** Whether the admin requires it (it can still change, but not be removed) */
  isInitialBudgetRequired: boolean
  income: number
  expenses: number
  giftSpend: number
  balance: number
  entries: FinanceEntry[]
  daily: DailyTotals[]
  byCategory: CategoryTotal[]
  budget: BudgetSummary
}
