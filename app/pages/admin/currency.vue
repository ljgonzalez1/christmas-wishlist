<script setup lang="ts">
import { CURRENCY_CODES } from '#shared/i18n/currencies'
import { useCurrencyChange } from '~/composables/currency-change'
import { useI18n } from '~/composables/i18n'

definePageMeta({ layout: 'admin' })
const { translate, formatDate } = useI18n()
useHead(() => ({ title: translate('admin.currency.title') }))
const { overview, currentCurrency, targetCurrency, quote, isManual, manualRate, isQuoting, isApplying, quoteError, rate, previewText, requestQuote, applyCurrencyChange } = await useCurrencyChange()
const fieldIds = { target: useId(), rate: useId() }
</script>

<template>
  <div class="grid gap-3 sm:gap-5">
    <PageHeader
      :title="translate('admin.currency.title')"
      :lead="translate('admin.currency.lead')"
    />
    <section class="card grid gap-3 sm:gap-4">
      <p class="text-lg font-bold">
        {{ translate('admin.currency.current', { currency: translate(`admin.currency.names.${currentCurrency}`) }) }}
      </p>
      <div class="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end sm:gap-4">
        <div>
          <label
            :for="fieldIds.target"
            class="label"
          >{{ translate('admin.currency.target') }}<RequiredMark :is-required="true" /></label>
          <select
            :id="fieldIds.target"
            v-model="targetCurrency"
            class="input"
          >
            <option
              v-for="code in CURRENCY_CODES"
              :key="code"
              :value="code"
              :disabled="code === currentCurrency"
            >
              {{ translate(`admin.currency.names.${code}`) }}
            </option>
          </select>
        </div>
        <button
          type="button"
          class="btn btn-ghost"
          :disabled="isQuoting || targetCurrency === currentCurrency"
          @click="requestQuote"
        >
          <span
            v-if="isQuoting"
            class="spinner"
          />{{ translate('admin.currency.quote') }}
        </button>
      </div>
      <p
        v-if="quote && !isManual"
        class="glass-soft p-3"
      >
        <span class="block font-bold">{{ translate('admin.currency.rate', { from: quote.from, rate: String(Number(quote.rate.toPrecision(8))), to: quote.to }) }}</span>
        <span class="block text-sm text-muted">{{ translate('admin.currency.source', { source: quote.source, date: formatDate(quote.date) }) }}</span>
      </p>
      <p
        v-if="quoteError"
        class="field-error"
        role="alert"
      >
        {{ quoteError }}
      </p>
      <SettingSwitch
        v-model="isManual"
        :label="translate('admin.currency.manual')"
      />
      <div
        v-if="isManual"
        class="max-w-sm"
      >
        <label
          :for="fieldIds.rate"
          class="label"
        >{{ translate('admin.currency.manualRate', { from: currentCurrency, to: targetCurrency }) }}<RequiredMark :is-required="false" /></label>
        <input
          :id="fieldIds.rate"
          v-model="manualRate"
          class="input"
          inputmode="decimal"
          autocomplete="off"
          placeholder="0.00105"
        >
      </div>
      <p
        v-if="previewText"
        class="glass-soft border-gold-400 bg-gold-400/10 p-3 font-semibold"
      >
        {{ previewText }}
      </p>
      <div>
        <button
          type="button"
          class="btn btn-primary"
          :disabled="!rate || isApplying || targetCurrency === currentCurrency"
          @click="applyCurrencyChange"
        >
          <span
            v-if="isApplying"
            class="spinner"
          />{{ translate('admin.currency.apply') }}
        </button>
      </div>
    </section>
    <CurrencyHistory
      v-if="overview?.history.length"
      :changes="overview.history"
    />
  </div>
</template>
