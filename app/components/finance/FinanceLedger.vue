<script setup lang="ts">
import { TUNING } from '#shared/config/tuning'
import type { FinanceEntry } from '#shared/contracts/spending'
import { useFinanceLedger } from '~/composables/finance-ledger'
import { useI18n } from '~/composables/i18n'

/** The ledger: the entry form and every entry, newest first. */
const props = defineProps<{ entries: FinanceEntry[] }>()
const emit = defineEmits<{ changed: [] }>()
const { translate, formatMoney, formatDate } = useI18n()
const { values, errors, isBusy, startEditingEntry, resetLedgerForm, saveLedgerEntry, deleteLedgerEntry } = useFinanceLedger(async () => emit('changed'))
const { fieldErrors, formError } = errors
const MAX_CATEGORY_SUGGESTIONS = TUNING.appComponentsFinanceFinanceLedger.MAX_CATEGORY_SUGGESTIONS
const categorySuggestions = computed(() => [...new Set(props.entries.map(entry => entry.category).filter((category): category is string => !!category))].slice(0, MAX_CATEGORY_SUGGESTIONS))

function describeEntry(entry: FinanceEntry): string {
  return entry.note || entry.category || (entry.kind === 'income' ? translate('finance.incomeOne') : translate('finance.expense'))
}
</script>

<template>
  <section class="card grid gap-3 sm:gap-5">
    <h2 class="section-title">
      {{ translate('finance.ledger') }}
    </h2>
    <p class="-mt-2 text-sm text-muted sm:-mt-3">
      {{ translate('finance.ledgerHint') }}
    </p>
    <LedgerEntryForm
      :values="values"
      :field-errors="fieldErrors"
      :category-suggestions="categorySuggestions"
      :is-busy="isBusy"
      @submit="saveLedgerEntry"
      @cancel="resetLedgerForm"
    />
    <p
      v-if="formError"
      class="field-error"
      role="alert"
    >
      {{ formError }}
    </p>
    <ul
      v-if="entries.length"
      class="grid gap-1.5 sm:gap-2"
    >
      <li
        v-for="entry in entries"
        :key="entry.id"
        class="glass-soft flex flex-wrap items-center gap-x-3 gap-y-1 px-2.5 py-2 sm:px-3"
      >
        <span
          class="font-extrabold tabular-nums"
          :class="entry.kind === 'income' ? 'text-ok' : 'text-bad'"
        >{{ entry.kind === 'income' ? '+' : '−' }}{{ formatMoney(entry.amount) }}</span>
        <span class="min-w-0 flex-1">
          <span class="block truncate font-semibold">{{ describeEntry(entry) }}</span>
          <span class="block text-xs text-muted">{{ formatDate(entry.occurredOn) }}<template v-if="entry.category"> · {{ entry.category }}</template></span>
        </span>
        <button
          type="button"
          class="btn btn-ghost btn-sm"
          @click="startEditingEntry(entry)"
        >
          {{ translate('common.edit') }}
        </button>
        <button
          type="button"
          class="btn btn-danger btn-sm"
          @click="deleteLedgerEntry(entry)"
        >
          {{ translate('common.delete') }}
        </button>
      </li>
    </ul>
    <EmptyState
      v-else
      :text="translate('finance.empty')"
    />
  </section>
</template>
