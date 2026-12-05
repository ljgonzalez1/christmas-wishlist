<script setup lang="ts">
import type { BudgetSummary } from '#shared/contracts/spending'
import { describeBudgetStatus } from '#shared/domain/budget-status'
import { refreshBudgetStatus } from '~/composables/budget-status'
import { useI18n } from '~/composables/i18n'

/**
 * The budget (16.6: initial budget + incomes − other expenses of the finances), the spend (my share of what I
 * reserved + extras) and what is left. Only its owner sees it; "Edit" changes the initial budget.
 */
const props = defineProps<{ summary: BudgetSummary | null }>()
const emit = defineEmits<{ updated: [] }>()
const { translate, formatMoney } = useI18n()
const isEditing = ref(false)
/** The real share (it can pass 100 %); the bar stops at full width */
const usedPercent = computed(() => {
  const summary = props.summary
  return summary?.budget && summary.budget > 0 ? Math.round((summary.spent / summary.budget) * 100) : 0
})
const barPercent = computed(() => Math.min(100, usedPercent.value))
const isOverBudget = computed(() => (props.summary?.remaining ?? 0) < 0)
/** Stays on screen while little is left or the budget is passed (the navigation marks it too) */
const notice = computed(() => {
  const status = describeBudgetStatus(props.summary?.budget ?? null, props.summary?.spent ?? 0)
  if (status.state === 'over') return { tone: 'bad', text: translate('budget.noticeOver', { amount: formatMoney(-(status.remaining ?? 0)) }) }
  if (status.state === 'near') return { tone: 'warn', text: translate('budget.noticeNear', { amount: formatMoney(status.remaining), pct: status.usedPercent }) }
  return null
})
const remainingText = computed(() => {
  const remaining = props.summary?.remaining
  return remaining === null || remaining === undefined ? translate('common.dash') : formatMoney(remaining)
})

function finishEditing(): void {
  isEditing.value = false
  emit('updated')
  void refreshBudgetStatus()
}
</script>

<template>
  <section class="card grid gap-4">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 class="section-title">
        {{ translate('budget.title') }}
      </h2>
      <button
        type="button"
        class="btn btn-ghost btn-sm"
        @click="isEditing = true"
      >
        {{ summary?.initialBudget !== null && summary?.initialBudget !== undefined ? translate('budget.edit') : translate('budget.define') }}
      </button>
    </div>
    <p
      v-if="notice"
      role="status"
      class="glass-soft flex items-start gap-2 p-3 text-sm font-semibold"
      :class="notice.tone === 'bad' ? 'border-bad/50 bg-bad/10 text-bad' : 'border-warn/50 bg-warn/10'"
      :data-budget-notice="notice.tone"
    >
      <span aria-hidden="true">{{ notice.tone === 'bad' ? '⚠️' : '⏳' }}</span>
      <span class="min-w-0">{{ notice.text }}</span>
    </p>
    <dl class="grid gap-3 sm:grid-cols-3">
      <div class="glass-soft p-3">
        <dt class="text-sm text-muted">
          {{ translate('budget.budget') }}
        </dt>
        <dd class="text-xl font-extrabold">
          {{ summary?.budget !== null && summary?.budget !== undefined ? formatMoney(summary.budget) : translate('common.dash') }}
        </dd>
      </div>
      <div class="glass-soft p-3">
        <dt class="text-sm text-muted">
          {{ translate('budget.spent') }}
        </dt>
        <dd class="text-xl font-extrabold">
          {{ formatMoney(summary?.spent ?? 0) }}
        </dd>
      </div>
      <div class="glass-soft p-3">
        <dt class="text-sm text-muted">
          {{ translate('budget.remaining') }}
        </dt>
        <dd
          class="text-xl font-extrabold"
          :class="isOverBudget ? 'text-bad' : 'text-ok'"
        >
          {{ remainingText }}
        </dd>
      </div>
    </dl>
    <p
      v-if="summary && summary.budget !== null && (summary.income || summary.otherExpenses)"
      class="text-sm text-muted"
    >
      {{ translate('budget.composition', { initial: formatMoney(summary.initialBudget ?? 0), income: formatMoney(summary.income), other: formatMoney(summary.otherExpenses) }) }}
    </p>
    <p class="text-sm text-muted">
      {{ translate('budget.breakdown', { reserved: formatMoney(summary?.reservedTotal ?? 0), extras: formatMoney(summary?.extrasTotal ?? 0) }) }}
    </p>
    <div
      v-if="summary?.budget && summary.budget > 0"
      class="grid gap-1"
    >
      <div
        class="h-3 overflow-hidden rounded-full bg-surface-soft"
        role="progressbar"
        :aria-valuenow="barPercent"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-label="translate('budget.progress', { pct: usedPercent })"
      >
        <div
          class="h-full rounded-full transition-all"
          :class="isOverBudget ? 'bg-bad' : 'bg-linear-to-r from-pine-500 to-gold-500'"
          :style="{ width: `${barPercent}%` }"
        />
      </div>
      <p class="text-xs text-muted">
        {{ translate('budget.progress', { pct: usedPercent }) }}
      </p>
    </div>
    <BudgetDialog
      :open="isEditing"
      :current-budget="summary?.initialBudget ?? null"
      @close="isEditing = false"
      @saved="finishEditing"
    />
  </section>
</template>
