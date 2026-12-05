<script setup lang="ts">
import type { GiftKind } from '#shared/constants/statuses'
import { useI18n } from '~/composables/i18n'

/**
 * The range of money or a gift card (minor units of the site's currency, 0 ≤ minimum ≤ maximum). The maximum is
 * always required; the minimum follows the admin's setting (0 when hidden).
 */
const minimum = defineModel<number | null>('minimum', { required: true })
const maximum = defineModel<number | null>('maximum', { required: true })
const props = defineProps<{ kind: GiftKind, isMinimumShown: boolean, isMinimumRequired: boolean, errors: Record<string, string> }>()
const { translate } = useI18n()
const fieldIds = { minimum: useId(), maximum: useId(), hint: useId() }
const hint = computed(() => (props.kind === 'giftcard' ? translate('giftForm.giftcardRangeHint') : translate('giftForm.moneyRangeHint')))
</script>

<template>
  <div v-if="isMinimumShown">
    <label
      :for="fieldIds.minimum"
      class="label"
    >{{ translate('giftForm.amountMin') }}<RequiredMark :is-required="isMinimumRequired" /></label>
    <MoneyInput
      :id="fieldIds.minimum"
      v-model="minimum"
      :required="isMinimumRequired"
      :placeholder="translate('giftForm.amountMinPh')"
      :describedby="fieldIds.hint"
      :invalid="!!errors.amountMin"
    />
    <FieldError :message="errors.amountMin" />
  </div>
  <div>
    <label
      :for="fieldIds.maximum"
      class="label"
    >{{ translate('giftForm.amountMax') }}<RequiredMark :is-required="true" /></label>
    <MoneyInput
      :id="fieldIds.maximum"
      v-model="maximum"
      required
      :describedby="fieldIds.hint"
      :invalid="!!errors.amountMax"
    />
    <FieldError :message="errors.amountMax" />
  </div>
  <p
    :id="fieldIds.hint"
    class="hint md:col-span-2"
  >
    {{ hint }}
  </p>
</template>
