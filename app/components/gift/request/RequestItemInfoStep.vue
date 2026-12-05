<script setup lang="ts">
import { SET_UNITS_MAX } from '#shared/validation/gift-sets'
import type { GiftRequestState } from '~/composables/gift-request'
import { useGiftFieldModes } from '~/composables/gift-field-modes'
import { useI18n } from '~/composables/i18n'
import { useSiteSettings } from '~/composables/site-settings'
import type { DraftEntry } from '~/utils/gift-request/draft'
import { isOptionalityAsked, isQuantityAsked } from '~/utils/gift-request/visibility'

/**
 * 16.14.0: the gift itself: its name, its photos (the main one first, up to 7) and how many — on its own with the
 * "some or all" question; in a pack, its units in each pack — and, in a pack that goes all together, whether it is
 * essential. Each field as the admin set it.
 */
const props = defineProps<{ state: GiftRequestState, entry: DraftEntry, errors: Record<string, string>, initialFile: File | null }>()
const { translate } = useI18n()
const settings = useSiteSettings()
const { isShown, isRequired, isRecommended } = useGiftFieldModes(() => 'item')
const fieldIds = { name: useId(), units: useId() }
const values = toRef(props.entry, 'values')
const photos = toRef(props.entry, 'photos')
const isUnitsAsked = computed(() => isQuantityAsked(props.state.draft, settings.value))
const isSingle = computed(() => props.state.draft.mode === 'single')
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
      :required="isRequired('name')"
      :placeholder="translate('giftForm.namePh')"
      :aria-invalid="!!errors.name"
      :aria-describedby="errors.name ? `${fieldIds.name}-error` : undefined"
    >
    <FieldError
      :id="`${fieldIds.name}-error`"
      :message="errors.name"
    />
  </div>
  <GiftPhotoSet
    v-if="isShown('photo')"
    v-model="photos"
    class="md:col-span-2"
    keep-previews
    :initial-file="initialFile"
    :required="isRequired('photo')"
    :recommended="isRecommended('photo')"
    :error="errors.photo ?? null"
  />
  <GiftQuantityFields
    v-if="isUnitsAsked && isSingle"
    :values="values"
    :errors="errors"
    :saved-quantity="null"
  />
  <div v-else-if="isUnitsAsked">
    <label
      :for="fieldIds.units"
      class="label"
    >{{ translate('giftRequest.units') }}<RequiredMark :is-required="true" /></label>
    <UnitsStepper
      :id="fieldIds.units"
      v-model="values.quantity"
      :min="1"
      :max="SET_UNITS_MAX"
      :invalid="!!errors.quantity"
    />
    <p class="hint">
      {{ translate('giftRequest.unitsHint', { max: SET_UNITS_MAX }) }}
    </p>
  </div>
  <RequestEssentialChoice
    v-if="isEssentialAsked"
    v-model="entry.isOptional"
  />
</template>
