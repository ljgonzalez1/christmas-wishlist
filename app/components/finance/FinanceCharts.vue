<script setup lang="ts">
import type { ChartSeriesRow, ChartStage } from '~/utils/charts/chart-model'
import { useI18n } from '~/composables/i18n'

/** Spend by stage and per person; income vs expenses per month and expenses by category. */
defineProps<{ spendByStage: ChartStage[], spendByPerson: ChartSeriesRow[], dailyTotals: ChartSeriesRow[], expensesByCategory: ChartSeriesRow[] }>()
const { translate, formatMoney } = useI18n()
</script>

<template>
  <section class="card grid gap-3 sm:gap-6">
    <StageBar
      :title="translate('finance.byStage')"
      :stages="spendByStage"
      :format="formatMoney"
    />
    <StackedBars
      v-if="spendByPerson.length"
      :title="translate('finance.perPerson')"
      :rows="spendByPerson"
      :series="[translate('finance.reserved'), translate('finance.extras')]"
      :format="formatMoney"
    />
    <EmptyState
      v-else
      :text="translate('finance.noSpend')"
    />
  </section>
  <section
    v-if="dailyTotals.length || expensesByCategory.length"
    class="card grid gap-3 sm:gap-6"
  >
    <GroupedColumns
      v-if="dailyTotals.length"
      :title="translate('finance.daily')"
      :groups="dailyTotals"
      :row-header="translate('charts.day')"
      :series="[translate('finance.income'), translate('finance.expenses')]"
      :format="formatMoney"
    />
    <StackedBars
      v-if="expensesByCategory.length"
      :title="translate('finance.byCategory')"
      :rows="expensesByCategory"
      :series="[translate('finance.expenses')]"
      :format="formatMoney"
    />
  </section>
</template>
