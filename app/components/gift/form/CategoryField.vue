<script setup lang="ts">
import type { GiftKind } from '#shared/constants/statuses'
import { useCategories } from '~/composables/categories'
import { useGiftFieldModes } from '~/composables/gift-field-modes'
import { useI18n } from '~/composables/i18n'
import type { GiftFormValues } from '~/utils/gift-form-values'

/** The category of a gift (items, and gift cards when the admin shows it), as the admin configured it. */
const props = defineProps<{ values: GiftFormValues, errors: Record<string, string>, kind: GiftKind }>()
const { translate, getCategoryName } = useI18n()
const { categories } = useCategories()
const fieldId = useId()
const form = toRef(props, 'values')
const { isShown, isRequired, isRecommended } = useGiftFieldModes(() => props.kind)
</script>

<template>
  <div v-if="isShown('category')">
    <label
      :for="fieldId"
      class="label"
    >{{ translate('giftForm.category') }}<RequiredMark
      :is-required="isRequired('category')"
      :is-recommended="isRecommended('category')"
    /></label>
    <select
      :id="fieldId"
      v-model="form.categoryId"
      class="input"
      :aria-invalid="!!errors.categoryId"
    >
      <option :value="null">
        {{ translate('giftForm.noCategory') }}
      </option>
      <option
        v-for="category in categories"
        :key="category.id"
        :value="category.id"
      >
        {{ category.emoji }} {{ getCategoryName(category) }}
      </option>
    </select>
    <FieldError :message="errors.categoryId" />
  </div>
</template>
