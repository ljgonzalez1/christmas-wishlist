<script setup lang="ts">
import { useCachedLoader } from '~/composables/cached-data'
import { useFinanceCharts } from '~/composables/finance-charts'
import { useGiftListVersion } from '~/composables/gift-dialogs'
import { useI18n } from '~/composables/i18n'
import { useFinanceService } from '~/composables/services'

/**
 * Personal finances (16.6: one number): the initial budget, the incomes and expenses that add to or take from it, the
 * Christmas spend taken from it, how it splits per person and by stage, income vs expenses per day and the ledger.
 * Only the member sees their own numbers.
 */
const { translate } = useI18n()
useHead(() => ({ title: translate('finance.title') }))
const financeService = useFinanceService()
const { version } = useGiftListVersion()
const loader = useCachedLoader('finance', () => financeService.fetchFinanceSummary())
const request = useAsyncData('finance', loader.load, { watch: [version] })
loader.attach(request.data)
const { data: summary, refresh: refreshSummary } = await request
const { tiles, spendByPerson, spendByStage, dailyTotals, expensesByCategory } = useFinanceCharts(summary)
</script>

<template>
  <div class="grid gap-3 sm:gap-6">
    <PageHeader
      :title="translate('finance.title')"
      :lead="translate('finance.lead')"
    />
    <div
      v-if="!summary"
      class="grid place-items-center py-16"
    >
      <AppLoader />
    </div>
    <template v-else>
      <FinanceTiles :tiles="tiles" />
      <InitialBudgetCard
        :initial-budget="summary.initialBudget ?? null"
        :is-required="summary.isInitialBudgetRequired ?? false"
        @changed="refreshSummary"
      />
      <FinanceCharts
        :spend-by-stage="spendByStage"
        :spend-by-person="spendByPerson"
        :daily-totals="dailyTotals"
        :expenses-by-category="expensesByCategory"
      />
      <FinanceLedger
        :entries="summary.entries"
        @changed="refreshSummary"
      />
    </template>
  </div>
</template>
