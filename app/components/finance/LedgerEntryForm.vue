<script setup lang="ts">
import type { LedgerEntryValues } from '~/composables/finance-ledger'
import { useI18n } from '~/composables/i18n'

/** Add or edit one income or expense (the values object is edited in place). */
const props = defineProps<{ values: LedgerEntryValues, fieldErrors: Record<string, string>, categorySuggestions: string[], isBusy: boolean }>()
const emit = defineEmits<{ submit: [], cancel: [] }>()
const { translate } = useI18n()
const form = toRef(props, 'values')
const fieldIds = { amount: useId(), date: useId(), category: useId(), categories: useId(), note: useId() }
</script>

<template>
  <form
    method="post"
    class="grid grid-cols-2 gap-2 sm:gap-4 lg:grid-cols-6"
    novalidate
    @submit.prevent="emit('submit')"
  >
    <fieldset class="col-span-2">
      <legend class="label">
        {{ translate('finance.kind') }}
      </legend>
      <div class="flex flex-wrap gap-2">
        <button
          type="button"
          class="btn btn-sm flex-1"
          :class="form.kind === 'expense' ? 'btn-primary' : 'btn-ghost'"
          :aria-pressed="form.kind === 'expense'"
          @click="form.kind = 'expense'"
        >
          {{ translate('finance.expense') }}
        </button>
        <button
          type="button"
          class="btn btn-sm flex-1"
          :class="form.kind === 'income' ? 'btn-success' : 'btn-ghost'"
          :aria-pressed="form.kind === 'income'"
          @click="form.kind = 'income'"
        >
          {{ translate('finance.incomeOne') }}
        </button>
      </div>
    </fieldset>
    <div class="min-w-0 lg:col-span-2">
      <label
        :for="fieldIds.amount"
        class="label"
      >{{ translate('finance.amount') }}<RequiredMark :is-required="true" /></label>
      <MoneyInput
        :id="fieldIds.amount"
        v-model="form.amount"
        :invalid="!!fieldErrors.amount"
        :describedby="fieldErrors.amount ? `${fieldIds.amount}-error` : undefined"
      />
      <FieldError
        :id="`${fieldIds.amount}-error`"
        :message="fieldErrors.amount"
      />
    </div>
    <div class="min-w-0 lg:col-span-2">
      <label
        :for="fieldIds.date"
        class="label"
      >{{ translate('finance.date') }}<RequiredMark :is-required="false" /></label>
      <input
        :id="fieldIds.date"
        v-model="form.occurredOn"
        type="date"
        class="input"
      >
      <FieldError :message="fieldErrors.occurredOn" />
    </div>
    <div class="col-span-2 lg:col-span-2">
      <label
        :for="fieldIds.category"
        class="label"
      >{{ translate('finance.category') }}<RequiredMark :is-required="false" /></label>
      <input
        :id="fieldIds.category"
        v-model="form.category"
        class="input"
        maxlength="40"
        :list="fieldIds.categories"
      >
      <datalist :id="fieldIds.categories">
        <option
          v-for="category in categorySuggestions"
          :key="category"
          :value="category"
        />
      </datalist>
    </div>
    <div class="col-span-2 lg:col-span-4">
      <label
        :for="fieldIds.note"
        class="label"
      >{{ translate('finance.note') }}<RequiredMark :is-required="false" /></label>
      <input
        :id="fieldIds.note"
        v-model="form.note"
        class="input"
        maxlength="300"
      >
    </div>
    <div class="col-span-2 flex flex-wrap gap-2 lg:col-span-6">
      <button
        type="submit"
        class="btn btn-primary"
        :disabled="isBusy"
      >
        {{ form.id ? translate('common.saveChanges') : translate('finance.add') }}
      </button>
      <button
        v-if="form.id"
        type="button"
        class="btn btn-ghost"
        @click="emit('cancel')"
      >
        {{ translate('common.cancel') }}
      </button>
    </div>
    <RequiredLegend class="col-span-full" />
  </form>
</template>
