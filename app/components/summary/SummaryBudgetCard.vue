<script setup lang="ts">
import type { BudgetSummary } from '#shared/contracts/spending'
import { refreshBudgetStatus } from '~/composables/budget-status'
import { useI18n } from '~/composables/i18n'

/**
 * The budget at a glance (16.10.0): the budget in large type, what was spent and what is left, and the same
 * "initial budget" dialog as everywhere else (incomes and expenses stay in Finances).
 */
const props = defineProps<{ summary: BudgetSummary | null }>()
const emit = defineEmits<{ updated: [] }>()
const { translate, formatMoney } = useI18n()
const isEditing = ref(false)
const hasBudget = computed(() => props.summary?.budget !== null && props.summary?.budget !== undefined)
const remaining = computed(() => props.summary?.remaining ?? null)

function finishEditing(): void {
  isEditing.value = false
  emit('updated')
  void refreshBudgetStatus()
}
</script>

<template>
  <section
    class="card grid gap-3 sm:gap-4"
    :aria-label="translate('summary.budgetTitle')"
  >
    <div class="flex flex-wrap items-start justify-between gap-2">
      <div class="min-w-0">
        <h2 class="section-title">
          {{ translate('summary.budgetTitle') }}
        </h2>
        <p
          class="text-3xl font-extrabold tracking-tight sm:text-5xl"
          :class="hasBudget ? 'text-berry-600 dark:text-berry-400' : 'text-muted'"
        >
          {{ hasBudget ? formatMoney(summary?.budget) : translate('summary.budgetNone') }}
        </p>
      </div>
      <button
        type="button"
        class="btn btn-ghost btn-sm"
        @click="isEditing = true"
      >
        <LottieIcon name="pencil" />{{ summary?.initialBudget !== null && summary?.initialBudget !== undefined ? translate('summary.budgetEdit') : translate('summary.budgetDefine') }}
      </button>
    </div>
    <dl class="grid grid-cols-2 border-t border-line-soft pt-3 sm:pt-4">
      <div class="min-w-0 pr-3">
        <dt class="text-sm font-semibold text-muted">
          {{ translate('summary.spent') }}
        </dt>
        <dd class="text-xl font-extrabold sm:text-3xl">
          {{ formatMoney(summary?.spent ?? 0) }}
        </dd>
      </div>
      <div class="min-w-0 border-l border-line-soft pl-3 sm:pl-6">
        <dt class="text-sm font-semibold text-muted">
          {{ translate('summary.remaining') }}
        </dt>
        <dd
          class="text-xl font-extrabold sm:text-3xl"
          :class="remaining !== null && remaining < 0 ? 'text-bad' : ''"
        >
          {{ remaining === null ? translate('common.dash') : formatMoney(remaining) }}
        </dd>
      </div>
    </dl>
    <p class="text-xs text-muted sm:text-sm">
      {{ translate('summary.budgetHint') }}
    </p>
    <BudgetDialog
      :open="isEditing"
      :current-budget="summary?.initialBudget ?? null"
      @close="isEditing = false"
      @saved="finishEditing"
    />
  </section>
</template>
