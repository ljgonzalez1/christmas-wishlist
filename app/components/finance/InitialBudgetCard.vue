<script setup lang="ts">
import { refreshBudgetStatus } from '~/composables/budget-status'
import { useI18n } from '~/composables/i18n'
import { useFinanceService } from '~/composables/services'
import { useToast } from '~/composables/toast'
import { readFailureMessage } from '~/utils/failure-message'

/**
 * The initial budget (16.6): the one number the member manages. Incomes add to it, the expenses recorded take from
 * it and the Christmas spend comes out of it. It may be negative (debts) and always changed; removed only while the
 * admin does not require one.
 */
const props = defineProps<{ initialBudget: number | null, isRequired: boolean }>()
const emit = defineEmits<{ changed: [] }>()
const { translate, formatMoney } = useI18n()
const financeService = useFinanceService()
const toast = useToast()
const fieldId = useId()
const amount = ref<number | null>(props.initialBudget === null ? null : Math.abs(props.initialBudget))
const isNegative = ref((props.initialBudget ?? 0) < 0)
const isSaving = ref(false)

watch(() => props.initialBudget, (budget) => {
  amount.value = budget === null ? null : Math.abs(budget)
  isNegative.value = (budget ?? 0) < 0
})

async function saveInitialBudget(value: number | null): Promise<void> {
  isSaving.value = true
  try {
    await financeService.updateInitialBudget(value)
    toast.showSuccess(value === null ? translate('budget.removed') : translate('budget.saved', { amount: formatMoney(value) }))
    emit('changed')
    void refreshBudgetStatus()
  }
  catch (error) {
    toast.showError(readFailureMessage(error, translate('common.unknownError')))
  }
  finally {
    isSaving.value = false
  }
}

function submitInitialBudget(): void {
  if (amount.value === null) {
    if (!props.isRequired) void saveInitialBudget(null)
    return
  }
  void saveInitialBudget(Math.abs(amount.value) * (isNegative.value ? -1 : 1))
}
</script>

<template>
  <section class="card grid gap-2 sm:gap-3">
    <h2 class="section-title">
      {{ translate('finance.startTitle') }}
    </h2>
    <p class="text-muted">
      {{ translate('finance.startLead') }}
    </p>
    <form
      method="post"
      class="flex flex-wrap items-end gap-2 sm:gap-3"
      @submit.prevent="submitInitialBudget"
    >
      <div class="min-w-40 flex-1">
        <label
          :for="fieldId"
          class="label"
        >{{ translate('finance.startingBalance') }}<RequiredMark :is-required="isRequired" /></label>
        <MoneyInput
          :id="fieldId"
          v-model="amount"
          :required="isRequired"
        />
      </div>
      <label class="flex min-h-11 items-center gap-2 font-semibold">
        <input
          v-model="isNegative"
          type="checkbox"
          class="size-5 accent-berry-600"
        >
        {{ translate('finance.startNegative') }}
      </label>
      <button
        type="submit"
        class="btn btn-primary"
        :disabled="isSaving || (amount === null && (isRequired || initialBudget === null))"
      >
        {{ translate('common.save') }}
      </button>
      <button
        v-if="initialBudget !== null && !isRequired"
        type="button"
        class="btn btn-ghost"
        :disabled="isSaving"
        @click="saveInitialBudget(null)"
      >
        {{ translate('finance.startRemove') }}
      </button>
    </form>
    <p
      v-if="initialBudget === null || isRequired"
      class="hint"
    >
      {{ initialBudget === null ? translate('finance.startNotSet') : isRequired ? translate('finance.startRequired') : '' }}
    </p>
  </section>
</template>
