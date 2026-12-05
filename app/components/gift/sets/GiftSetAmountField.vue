<script setup lang="ts">
import type { Gift } from '#shared/contracts/gift'
import { isOpenAmountRange } from '#shared/domain/amount-gifts'
import { useI18n } from '~/composables/i18n'
import { useSiteSettings } from '~/composables/site-settings'
import { readElementRange } from '~/utils/gift-sets'

/**
 * 16.14.0: how much a giver gives of a pack's money or gift card (for one unit: one card, the money of one pack),
 * inside the range its owner asked for.
 */
const amount = defineModel<number | null>({ required: true })
const props = defineProps<{ element: Gift, units: number, isValid: boolean }>()
const { translate, formatMoney, describeGiftName } = useI18n()
const fieldIds = { amount: useId(), hint: useId() }
const settings = useSiteSettings()
const range = computed(() => readElementRange(props.element))
const hint = computed(() => (isOpenAmountRange(range.value, settings.value.amountLimits.maximum)
  ? translate('giftDetail.anyAmount')
  : translate('sets.amountHint', { min: formatMoney(range.value.min), max: formatMoney(range.value.max) })))
</script>

<template>
  <div class="w-full basis-full sm:max-w-xs">
    <label
      :for="fieldIds.amount"
      class="label"
    >{{ translate('sets.amountLabel', { name: describeGiftName(element) }) }}<RequiredMark :is-required="true" /></label>
    <MoneyInput
      :id="fieldIds.amount"
      v-model="amount"
      required
      :invalid="amount !== null && !isValid"
      :describedby="fieldIds.hint"
    />
    <p
      :id="fieldIds.hint"
      class="hint"
    >
      {{ hint }}<span v-if="units > 1"> · {{ translate('sets.amountEach', { count: units }) }}</span>
    </p>
  </div>
</template>
