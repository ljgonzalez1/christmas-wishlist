<script setup lang="ts">
import { TUNING } from '#shared/config/tuning'
import { useGiftFieldModes } from '~/composables/gift-field-modes'
import { useI18n } from '~/composables/i18n'
import type { GiftEditLocks } from '~/utils/gift-edit-locks'
import type { GiftFormValues } from '~/utils/gift-form-values'

/**
 * The fields of the gift form for its kind, as the admin configured them: hidden ones are not shown, optional ones
 * say so and required ones carry a red asterisk. The maximum of money and gift cards is always required. Fields the
 * admin's rules lock now (fixed once saved, or kept once somebody took it) are disabled.
 */
const props = withDefaults(defineProps<{ values: GiftFormValues, errors: Record<string, string>, savedQuantity: number | null, locks?: GiftEditLocks }>(), { locks: () => ({}) })
const { translate } = useI18n()
const NOTES_MAX_LENGTH = TUNING.appComponentsGiftGiftFormFields.NOTES_MAX_LENGTH
const fieldIds = { name: useId(), notes: useId() }
const form = toRef(props, 'values')
const { isShown, isRequired, isRecommended } = useGiftFieldModes(() => props.values.kind)
const NAME_PLACEHOLDERS = { item: 'giftForm.namePh', money: 'giftForm.nameMoneyPh', giftcard: 'giftForm.nameGiftcardPh' } as const
</script>

<template>
  <div
    v-if="isShown('name')"
    class="md:col-span-2"
  >
    <label
      :for="fieldIds.name"
      class="label"
    >{{ translate('giftForm.name') }}<RequiredMark
      :is-required="isRequired('name')"
      :is-recommended="isRecommended('name')"
    /></label>
    <input
      :id="fieldIds.name"
      v-model="form.name"
      class="input"
      maxlength="120"
      :disabled="locks.name"
      :required="isRequired('name')"
      :placeholder="translate(NAME_PLACEHOLDERS[form.kind])"
      :aria-invalid="!!errors.name"
      :aria-describedby="errors.name ? `${fieldIds.name}-error` : undefined"
    >
    <FieldError
      :id="`${fieldIds.name}-error`"
      :message="errors.name"
    />
  </div>
  <!-- display: contents keeps the grid; a disabled fieldset disables every field inside it -->
  <fieldset
    v-if="form.kind !== 'item'"
    class="contents"
    :disabled="locks.amounts"
  >
    <MoneyRangeFields
      v-model:minimum="form.amountMin"
      v-model:maximum="form.amountMax"
      :kind="form.kind"
      :is-minimum-shown="isShown('amountMin')"
      :is-minimum-required="isRequired('amountMin')"
      :errors="errors"
    />
  </fieldset>
  <GiftcardFields
    v-if="form.kind === 'giftcard'"
    :values="values"
    :errors="errors"
    :locks="locks"
  />
  <ItemFields
    v-if="form.kind === 'item'"
    :values="values"
    :errors="errors"
    :saved-quantity="savedQuantity"
    :locks="locks"
  />
  <PriorityPicker
    v-model="form.priority"
    class="md:col-span-2"
    :disabled="locks.priority"
  />
  <div
    v-if="isShown('notes')"
    class="md:col-span-2"
  >
    <label
      :for="fieldIds.notes"
      class="label"
    >{{ translate('giftForm.notes') }}<RequiredMark
      :is-required="isRequired('notes')"
      :is-recommended="isRecommended('notes')"
    /></label>
    <textarea
      :id="fieldIds.notes"
      v-model="form.notes"
      class="input"
      :maxlength="NOTES_MAX_LENGTH"
      :disabled="locks.notes"
      :required="isRequired('notes')"
      :placeholder="translate('giftForm.notesPh')"
      :aria-invalid="!!errors.notes"
    />
    <FieldError :message="errors.notes" />
    <p class="hint text-right">
      {{ translate('giftForm.counter', { count: form.notes.length, max: NOTES_MAX_LENGTH }) }}
    </p>
  </div>
</template>
