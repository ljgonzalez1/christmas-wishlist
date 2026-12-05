<script setup lang="ts">
import { useI18n } from '~/composables/i18n'

/**
 * An item's price with discount: only once there is a link (the offer lives there). It is shown to givers as
 * information; what they spend and count in their budget is the price.
 */
const salePrice = defineModel<number | null>({ required: true })
const props = withDefaults(defineProps<{ hasLink: boolean, error?: string | null }>(), { error: null })
const { translate } = useI18n()
const fieldId = useId()
const hintId = useId()
</script>

<template>
  <div>
    <label
      :for="fieldId"
      class="label"
    >{{ translate('giftForm.salePrice') }}<RequiredMark :is-required="false" /></label>
    <!-- A disabled fieldset disables the input inside it (display: contents keeps the layout) -->
    <fieldset
      class="contents"
      :disabled="!props.hasLink"
    >
      <MoneyInput
        :id="fieldId"
        v-model="salePrice"
        :invalid="!!error"
        :describedby="error ? `${fieldId}-error` : hintId"
      />
    </fieldset>
    <p
      :id="hintId"
      class="hint"
    >
      {{ props.hasLink ? translate('giftForm.salePriceHint') : translate('giftForm.salePriceNeedsLink') }}
    </p>
    <FieldError
      :id="`${fieldId}-error`"
      :message="error"
    />
  </div>
</template>
