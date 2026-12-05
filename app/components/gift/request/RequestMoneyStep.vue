<script setup lang="ts">
import { TUNING } from '#shared/config/tuning'
import type { GiftRequestState } from '~/composables/gift-request'
import { useGiftFieldModes } from '~/composables/gift-field-modes'
import { useI18n } from '~/composables/i18n'
import { useSiteSettings } from '~/composables/site-settings'
import type { DraftEntry } from '~/utils/gift-request/draft'
import { isOptionalityAsked } from '~/utils/gift-request/visibility'

/**
 * 16.14.0: money in one screen (method, range and preferences together): its name when the admin asks for one, how
 * the amount is set, a description, how much it is wanted and, in a pack that goes all together, whether it is
 * essential.
 */
const props = defineProps<{ state: GiftRequestState, entry: DraftEntry, errors: Record<string, string> }>()
const { translate } = useI18n()
const settings = useSiteSettings()
const { isShown, isRequired, isRecommended } = useGiftFieldModes(() => 'money')
const fieldIds = { name: useId(), notes: useId() }
const values = toRef(props.entry, 'values')
const NOTES_MAX_LENGTH = TUNING.appComponentsGiftGiftFormFields.NOTES_MAX_LENGTH
const isEssentialAsked = computed(() => isOptionalityAsked(props.state.draft, settings.value, props.entry))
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
      v-model="values.name"
      class="input"
      maxlength="120"
      :placeholder="translate('giftForm.nameMoneyPh')"
      :aria-invalid="!!errors.name"
    >
    <FieldError :message="errors.name" />
  </div>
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
  <RequestEssentialChoice
    v-if="isEssentialAsked"
    v-model="entry.isOptional"
  />
</template>
