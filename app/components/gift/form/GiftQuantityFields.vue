<script setup lang="ts">
import { MAX_GIFT_QUANTITY } from '#shared/domain/gift-units'
import { useI18n } from '~/composables/i18n'
import { useSiteSettings } from '~/composables/site-settings'
import type { GiftFormValues } from '~/utils/gift-form-values'

/**
 * How many units (x1 by default) and, with several, whether givers may take some or must take them all. While the
 * admin turns quantities off, a new gift is x1 and an existing one keeps its count (shown, not editable).
 */
const props = defineProps<{ values: GiftFormValues, errors: Record<string, string>, savedQuantity: number | null }>()
const { translate } = useI18n()
const settings = useSiteSettings()
const form = toRef(props, 'values')
const fieldIds = { quantity: useId(), hint: useId(), partial: useId() }
const groupName = useId()
const isEditable = computed(() => settings.value.quantityMode === 'available')
const isShown = computed(() => isEditable.value || (props.savedQuantity ?? 1) > 1)

/** Among a group's options the same choice reads as picking colors or models, not units of one gift. */
function describePartialHint(isPartial: boolean): 'giftForm.partialSomeHint' | 'giftForm.partialAllHint' | 'groups.partialSomeHint' | 'groups.partialAllHint' {
  if (props.values.grouping === 'option') return isPartial ? 'groups.partialSomeHint' : 'groups.partialAllHint'
  return isPartial ? 'giftForm.partialSomeHint' : 'giftForm.partialAllHint'
}
</script>

<template>
  <div v-if="isShown">
    <label
      :for="fieldIds.quantity"
      class="label"
    >{{ form.grouping === 'option' ? translate('groups.quantity') : translate('giftForm.quantity') }}<RequiredMark :is-required="true" /></label>
    <UnitsStepper
      :id="fieldIds.quantity"
      v-model="form.quantity"
      :min="1"
      :max="MAX_GIFT_QUANTITY"
      :disabled="!isEditable"
      :describedby="fieldIds.hint"
      :invalid="!!errors.quantity"
    />
    <p
      :id="fieldIds.hint"
      class="hint"
    >
      {{ !isEditable ? translate('giftForm.quantityLocked', { count: form.quantity }) : form.grouping === 'option' ? translate('groups.quantityHint') : translate('giftForm.quantityHint', { max: MAX_GIFT_QUANTITY }) }}
    </p>
    <FieldError :message="errors.quantity" />
  </div>
  <fieldset
    v-if="isEditable && form.quantity > 1"
    class="md:col-span-2"
    :aria-invalid="!!errors.partialOk"
  >
    <legend class="label">
      {{ translate('giftForm.partialLabel', { count: form.quantity }) }}<RequiredMark :is-required="true" />
    </legend>
    <div class="grid gap-2 sm:grid-cols-2">
      <label
        v-for="option in [true, false]"
        :key="String(option)"
        class="glass-soft flex cursor-pointer items-start gap-2 px-3 py-2.5 has-[:checked]:border-berry-600 has-[:checked]:bg-berry-500/10"
      >
        <input
          v-model="form.partialOk"
          type="radio"
          :name="groupName"
          :value="option"
          required
          class="mt-1 shrink-0 accent-berry-600"
        >
        <span class="min-w-0">
          <span class="block font-semibold">{{ option ? translate('giftForm.partialSome') : translate('giftForm.partialAll') }}</span>
          <span class="hint block">{{ translate(describePartialHint(option)) }}</span>
        </span>
      </label>
    </div>
    <FieldError :message="errors.partialOk" />
  </fieldset>
</template>
