<script setup lang="ts">
import { useGiftFieldModes } from '~/composables/gift-field-modes'
import { useI18n } from '~/composables/i18n'
import type { DraftEntry } from '~/utils/gift-request/draft'

/**
 * 16.14.1: what helps to get an item right — size, color or model, its category, its description — and whether
 * second-hand will do; on the details screen of a gift on its own, folded under the shop in a request of several.
 */
const props = defineProps<{ entry: DraftEntry, errors: Record<string, string> }>()
const { translate } = useI18n()
const { isShown, isRequired, isRecommended } = useGiftFieldModes(() => 'item')
const fieldIds = { variant: useId(), secondhand: useId() }
const values = toRef(props.entry, 'values')
</script>

<template>
  <div
    v-if="isShown('variant')"
    class="md:col-span-2"
  >
    <label
      :for="fieldIds.variant"
      class="label"
    >{{ translate('giftForm.variant') }}<RequiredMark
      :is-required="isRequired('variant')"
      :is-recommended="isRecommended('variant')"
    /></label>
    <input
      :id="fieldIds.variant"
      v-model="values.variant"
      class="input"
      maxlength="120"
      :required="isRequired('variant')"
      :placeholder="translate('giftForm.variantPh')"
      :aria-invalid="!!errors.variant"
    >
    <FieldError :message="errors.variant" />
  </div>
  <CategoryField
    :values="values"
    :errors="errors"
    kind="item"
  />
  <RequestNotesField
    :entry="entry"
    :errors="errors"
    kind="item"
  />
  <slot />
  <label
    :for="fieldIds.secondhand"
    class="flex cursor-pointer items-center gap-3 font-semibold md:col-span-2"
  >
    <input
      :id="fieldIds.secondhand"
      v-model="values.secondhandOk"
      type="checkbox"
      class="size-5 shrink-0 accent-berry-600"
    >
    {{ translate('giftForm.secondhand') }}
  </label>
</template>
