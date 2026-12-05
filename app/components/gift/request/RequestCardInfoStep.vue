<script setup lang="ts">
import { SET_UNITS_MAX } from '#shared/validation/gift-sets'
import type { GiftRequestState } from '~/composables/gift-request'
import { useGiftFieldModes } from '~/composables/gift-field-modes'
import { useI18n } from '~/composables/i18n'
import { useSiteSettings } from '~/composables/site-settings'
import type { DraftEntry } from '~/utils/gift-request/draft'
import { isCardUnitsAsked, isOptionalityAsked } from '~/utils/gift-request/visibility'

/**
 * 16.14.0: which gift card ("Identificación" and "Información de la tienda" in one screen): its name when the admin
 * asks for one, the company or shop and its link (the card takes its colors and logo), its category; in a pack, how
 * many cards (a provisional question, hidden by default) and whether it is essential.
 */
const props = defineProps<{ state: GiftRequestState, entry: DraftEntry, errors: Record<string, string> }>()
const { translate } = useI18n()
const settings = useSiteSettings()
const { isShown, isRequired, isRecommended } = useGiftFieldModes(() => 'giftcard')
const fieldIds = { name: useId(), units: useId() }
const values = toRef(props.entry, 'values')
const isUnitsAsked = computed(() => isCardUnitsAsked(props.state.draft, settings.value))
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
      :placeholder="translate('giftForm.nameGiftcardPh')"
      :aria-invalid="!!errors.name"
    >
    <FieldError :message="errors.name" />
  </div>
  <GiftcardFields
    :values="values"
    :errors="errors"
  />
  <div v-if="isUnitsAsked">
    <label
      :for="fieldIds.units"
      class="label"
    >{{ translate('giftRequest.cardUnits') }}<RequiredMark :is-required="true" /></label>
    <UnitsStepper
      :id="fieldIds.units"
      v-model="entry.cardUnits"
      :min="1"
      :max="SET_UNITS_MAX"
    />
  </div>
  <RequestEssentialChoice
    v-if="isEssentialAsked"
    v-model="entry.isOptional"
  />
</template>
