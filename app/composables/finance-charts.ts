import { TUNING } from '#shared/config/tuning'
import type { Ref } from 'vue'
import type { FinanceSummary } from '#shared/contracts/spending'
import { getMonthName } from '#shared/i18n/calendar'
import type { ChartSeriesRow, ChartStage } from '~/utils/charts/chart-model'
import { useI18n } from './i18n'

export type TileTone = 'good' | 'bad' | 'neutral'

export interface FinanceTile {
  key: string
  label: string
  value: number
  hint: string
  tone: TileTone
}

const MAX_PEOPLE_ROWS = TUNING.appComposablesFinanceCharts.MAX_PEOPLE_ROWS
const MAX_CATEGORY_ROWS = TUNING.appComposablesFinanceCharts.MAX_CATEGORY_ROWS
const SHORT_MONTH_LENGTH = TUNING.appComposablesFinanceCharts.SHORT_MONTH_LENGTH

/** The numbers of the finance page shaped for the tiles and charts. */
export function useFinanceCharts(summary: Ref<FinanceSummary | null | undefined>) {
  const { translate, formatMoney, locale } = useI18n()

  const tiles = computed<FinanceTile[]>(() => {
    const current = summary.value
    if (!current) return []
    const isOverBudget = current.budget.remaining !== null && current.budget.remaining < 0
    return [
      { key: 'balance', label: translate('finance.balance'), value: current.balance, hint: current.balance < 0 ? translate('finance.negative') : translate('finance.balanceHint'), tone: current.balance < 0 ? 'bad' : 'good' },
      { key: 'gift', label: translate('finance.giftSpend'), value: current.giftSpend, hint: current.budget.budget === null ? translate('finance.noBudget') : translate('finance.ofBudget', { budget: formatMoney(current.budget.budget) }), tone: isOverBudget ? 'bad' : 'neutral' },
      { key: 'income', label: translate('finance.income'), value: current.income, hint: current.initialBudget === null ? translate('finance.startUnset') : translate('finance.start', { amount: formatMoney(current.initialBudget) }), tone: 'neutral' },
      { key: 'expenses', label: translate('finance.expenses'), value: current.expenses, hint: translate('finance.expensesHint'), tone: 'neutral' },
    ]
  })

  const spendByPerson = computed<ChartSeriesRow[]>(() => (summary.value?.budget.byPerson ?? []).slice(0, MAX_PEOPLE_ROWS)
    .map(person => ({ key: person.key, label: person.name, values: [person.reserved, person.extras] })))

  const spendByStage = computed<ChartStage[]>(() => {
    const stages = summary.value?.budget.byStage
    if (!stages) return []
    return (['planned', 'purchased', 'wrapped', 'delivered'] as const).map(stage => ({ key: stage, label: translate(`finance.stage.${stage}`), value: stages[stage] }))
  })

  /** One group per day with entries: "26 nov" */
  const dailyTotals = computed<ChartSeriesRow[]>(() => (summary.value?.daily ?? []).map(day => ({
    key: day.day,
    label: `${Number(day.day.slice(8, 10))} ${getMonthName(Number(day.day.slice(5, 7)), locale.value).slice(0, SHORT_MONTH_LENGTH)}`,
    values: [day.income, day.expenses],
  })))

  const expensesByCategory = computed<ChartSeriesRow[]>(() => (summary.value?.byCategory ?? []).slice(0, MAX_CATEGORY_ROWS)
    .map(category => ({ key: category.category || '-', label: category.category || translate('finance.noCategory'), values: [category.total] })))

  return { tiles, spendByPerson, spendByStage, dailyTotals, expensesByCategory }
}
