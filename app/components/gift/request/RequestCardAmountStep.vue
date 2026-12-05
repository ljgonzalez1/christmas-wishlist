<script setup lang="ts">
import { TUNING } from '#shared/config/tuning'
import { useGiftFieldModes } from '~/composables/gift-field-modes'
import { useI18n } from '~/composables/i18n'
import type { DraftEntry } from '~/utils/gift-request/draft'

/**
 * 16.14.0: the gift card's amount and preferences in one screen: how the amount is set ("Sorpréndanme" or a range),
 * its description (hidden by default) and how much it is wanted. In a list of gift cards each has its own stars.
 */
const props = defineProps<{ entry: DraftEntry, errors: Record<string, string>, place: string | null }>()
const { translate } = useI18n()
const { isShown, isRequired, isRecommended } = useGiftFieldModes(() => 'giftcard')
const fieldIds = { notes: useId() }
const values = toRef(props.entry, 'values')
const NOTES_MAX_LENGTH = TUNING.appComponentsGiftGiftFormFields.NOTES_MAX_LENGTH
</script>

<template>
  <RequestEntryHeader
    :entry="entry"
    :place="place"
  />
  <RequestAmountFields
    :entry="entry"
    :errors="errors"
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
      v-model="values.notes"
      class="input"
      :maxlength="NOTES_MAX_LENGTH"
      :placeholder="translate('giftForm.notesPh')"
      :aria-invalid="!!errors.notes"
    />
    <FieldError :message="errors.notes" />
  </div>
  <PriorityPicker
    v-model="values.priority"
    class="md:col-span-2"
  />
</template>
