<script setup lang="ts">
import { TUNING } from '#shared/config/tuning'
import type { GiftKind } from '#shared/constants/statuses'
import { useGiftFieldModes } from '~/composables/gift-field-modes'
import { useI18n } from '~/composables/i18n'
import type { DraftEntry } from '~/utils/gift-request/draft'

/** 16.14.1: the description of a gift of the request (formatted text), as the admin set it for its kind. */
const props = defineProps<{ entry: DraftEntry, errors: Record<string, string>, kind: GiftKind }>()
const { translate } = useI18n()
const { isShown, isRequired, isRecommended } = useGiftFieldModes(() => props.kind)
const fieldId = useId()
const values = toRef(props.entry, 'values')
const NOTES_MAX_LENGTH = TUNING.appComponentsGiftGiftFormFields.NOTES_MAX_LENGTH
</script>

<template>
  <div
    v-if="isShown('notes')"
    class="md:col-span-2"
  >
    <label
      :for="fieldId"
      class="label"
    >{{ translate('giftForm.notes') }}<RequiredMark
      :is-required="isRequired('notes')"
      :is-recommended="isRecommended('notes')"
    /></label>
    <textarea
      :id="fieldId"
      v-model="values.notes"
      class="input"
      :maxlength="NOTES_MAX_LENGTH"
      :required="isRequired('notes')"
      :placeholder="translate('giftForm.notesPh')"
      :aria-invalid="!!errors.notes"
    />
    <FieldError :message="errors.notes" />
    <p class="hint text-right">
      {{ translate('giftForm.counter', { count: values.notes.length, max: NOTES_MAX_LENGTH }) }}
    </p>
  </div>
</template>
