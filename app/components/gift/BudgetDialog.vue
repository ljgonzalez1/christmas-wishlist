<script setup lang="ts">
import { useI18n } from '~/composables/i18n'
import { useFinanceService } from '~/composables/services'
import { useSiteSettings } from '~/composables/site-settings'
import { useToast } from '~/composables/toast'
import { readFailureMessage } from '~/utils/failure-message'

/**
 * Sets the member's initial budget (16.6: kept in the finances; incomes and expenses there adjust it). Removing it is
 * possible while the admin does not require one.
 */
const props = defineProps<{ open: boolean, currentBudget: number | null }>()
const emit = defineEmits<{ close: [], saved: [] }>()
const { translate, formatMoney } = useI18n()
const financeService = useFinanceService()
const settings = useSiteSettings()
const isRequired = computed(() => settings.value.accountRequiredFields.initialBudget)
const toast = useToast()
const budget = ref<number | null>(props.currentBudget)
const isSaving = ref(false)
const inputId = useId()
const formId = useId()

watch(() => props.open, (isOpen) => {
  if (isOpen) budget.value = props.currentBudget
})

async function saveBudget(): Promise<void> {
  isSaving.value = true
  try {
    if (budget.value === null && isRequired.value) return
    await financeService.updateInitialBudget(budget.value)
    toast.showSuccess(budget.value !== null ? translate('budget.saved', { amount: formatMoney(budget.value) }) : translate('budget.removed'))
    emit('saved')
  }
  catch (error) {
    toast.showError(readFailureMessage(error, translate('common.unknownError')))
  }
  finally {
    isSaving.value = false
  }
}
</script>

<template>
  <BaseModal
    :open="open"
    :title="translate('budget.dialogTitle')"
    size="sm"
    @close="emit('close')"
  >
    <form
      :id="formId"
      method="post"
      class="grid gap-2"
      @submit.prevent="saveBudget"
    >
      <label
        :for="inputId"
        class="label"
      >{{ translate('budget.question') }}<RequiredMark :is-required="isRequired" /></label>
      <MoneyInput
        :id="inputId"
        v-model="budget"
        :required="isRequired"
      />
      <p class="hint">
        {{ isRequired ? translate('budget.hintRequired') : translate('budget.hint') }}
      </p>
    </form>
    <template #footer>
      <button
        type="button"
        class="btn btn-ghost"
        @click="emit('close')"
      >
        {{ translate('common.cancel') }}
      </button>
      <button
        type="submit"
        :form="formId"
        class="btn btn-primary"
        :disabled="isSaving"
      >
        {{ translate('common.save') }}
      </button>
    </template>
  </BaseModal>
</template>
