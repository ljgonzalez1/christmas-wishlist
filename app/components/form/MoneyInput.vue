<script setup lang="ts">
import { TUNING } from '#shared/config/tuning'
import { CURRENCY_DEFINITIONS } from '#shared/i18n/currencies'
import { parseMoney } from '#shared/i18n/money-parse'
import { useI18n } from '~/composables/i18n'

/**
 * An amount in the site's currency, typed in the regional format (CLP without decimals; USD/EUR… with two).
 * The model holds MINOR UNITS (or null when empty).
 */
const amount = defineModel<number | null>({ default: null })
const props = withDefaults(defineProps<{ id: string, required?: boolean, invalid?: boolean, describedby?: string, placeholder?: string }>(), {
  required: false, invalid: false, describedby: undefined, placeholder: undefined,
})
const emit = defineEmits<{ invalid: [message: string | null] }>()
const { locale, currency, formatAmount, translate } = useI18n()
const EXAMPLE_WHOLE_AMOUNT = TUNING.appComponentsFormMoneyInput.EXAMPLE_WHOLE_AMOUNT
const EXAMPLE_CENTS_AMOUNT = TUNING.appComponentsFormMoneyInput.EXAMPLE_CENTS_AMOUNT
const definition = computed(() => CURRENCY_DEFINITIONS[currency.value])
/** Always the symbol ($, €, £…), never letters */
const symbol = computed(() => definition.value.localSymbol)
const placeholderText = computed(() => props.placeholder ?? formatAmount(definition.value.exponent === 0 ? EXAMPLE_WHOLE_AMOUNT : EXAMPLE_CENTS_AMOUNT))
const typedText = ref(formatAmount(amount.value))
const localError = ref<string | null>(null)

watch([amount, locale, currency], () => {
  if (parseMoney(typedText.value, currency.value, locale.value) !== amount.value) typedText.value = formatAmount(amount.value)
})

function reportLocalError(message: string | null): void {
  localError.value = message
  emit('invalid', message)
}

function commitTypedAmount(): void {
  const raw = typedText.value.trim()
  if (!raw) {
    amount.value = null
    return reportLocalError(null)
  }
  const minorUnits = parseMoney(raw, currency.value, locale.value)
  if (minorUnits === null) return reportLocalError(translate('validation.money', { currency: currency.value }))
  reportLocalError(null)
  amount.value = minorUnits
  typedText.value = formatAmount(minorUnits)
}
</script>

<template>
  <div>
    <div class="relative">
      <span
        class="pointer-events-none absolute inset-y-0 left-3 grid place-items-center text-sm font-bold text-muted"
        aria-hidden="true"
      >{{ symbol }}</span>
      <input
        :id="props.id"
        v-model="typedText"
        class="input pl-9"
        :inputmode="definition.exponent === 0 ? 'numeric' : 'decimal'"
        autocomplete="off"
        :required="props.required"
        :placeholder="placeholderText"
        :aria-invalid="props.invalid || !!localError"
        :aria-describedby="props.describedby"
        @blur="commitTypedAmount"
        @change="commitTypedAmount"
      >
    </div>
    <p
      v-if="localError"
      class="field-error"
    >
      {{ localError }}
    </p>
  </div>
</template>
