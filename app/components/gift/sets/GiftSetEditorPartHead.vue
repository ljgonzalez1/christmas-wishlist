<script setup lang="ts">
import { faTrashCan } from '@fortawesome/free-solid-svg-icons'
import { useI18n } from '~/composables/i18n'
import type { DraftPart } from '~/utils/gift-set-draft'

/**
 * The top of one part in the combined gift's editor (16.11.1, from GiftSetEditor): its arrows, its name, whether it
 * is optional ("maybe D": whoever gives may leave it out), the minimum and maximum of a choice (no minimum when it
 * is optional: none is fine), "take out the part" and what it asks for in one line. Changes go up as events.
 */
const props = defineProps<{ part: DraftPart, index: number, count: number, isBusy: boolean, canRemove: boolean }>()
const emit = defineEmits<{
  move: [step: -1 | 1]
  label: [value: string]
  picks: [field: 'pickMin' | 'pickMax', value: number]
  optional: [isOptional: boolean]
  remove: []
}>()
const { translate } = useI18n()
const ids = useId()
const name = computed(() => props.part.label.trim() || translate('sets.partNumber', { number: props.index + 1 }))
const isChoice = computed(() => props.part.alternatives.length > 1)
const isOptional = computed(() => props.part.pickMin === 0)
const summary = computed(() => {
  const total = props.part.alternatives.length
  if (isOptional.value) return isChoice.value ? translate('sets.optionalSummary', { max: props.part.pickMax, total }) : translate('sets.optionalSummaryOne')
  return isChoice.value ? translate('sets.choiceSummary', { min: props.part.pickMin, max: props.part.pickMax, total }) : translate('sets.included')
})
</script>

<template>
  <div class="grid gap-2">
    <div class="flex flex-wrap items-end gap-2">
      <OptionOrderButtons
        :name="name"
        :is-first="index === 0"
        :is-last="index === count - 1"
        :disabled="isBusy"
        @move="step => emit('move', step)"
      />
      <div class="min-w-40 flex-1">
        <label
          :for="`${ids}-label`"
          class="label"
        >{{ translate('sets.partLabel', { number: index + 1 }) }}<RequiredMark :is-required="false" /></label>
        <input
          :id="`${ids}-label`"
          :value="part.label"
          class="input"
          maxlength="120"
          :placeholder="translate('sets.partLabelPh')"
          @input="emit('label', ($event.target as HTMLInputElement).value)"
        >
      </div>
      <div v-if="isChoice && !isOptional">
        <label
          :for="`${ids}-min`"
          class="label"
        >{{ translate('sets.pickMin') }}<RequiredMark :is-required="true" /></label>
        <UnitsStepper
          :id="`${ids}-min`"
          :model-value="part.pickMin"
          :min="1"
          :max="part.alternatives.length"
          @update:model-value="value => emit('picks', 'pickMin', value)"
        />
      </div>
      <div v-if="isChoice">
        <label
          :for="`${ids}-max`"
          class="label"
        >{{ translate('sets.pickMax') }}<RequiredMark :is-required="true" /></label>
        <UnitsStepper
          :id="`${ids}-max`"
          :model-value="part.pickMax"
          :min="1"
          :max="part.alternatives.length"
          @update:model-value="value => emit('picks', 'pickMax', value)"
        />
      </div>
      <button
        v-if="canRemove"
        type="button"
        class="btn btn-ghost btn-sm text-bad"
        :disabled="isBusy"
        @click="emit('remove')"
      >
        <FaIcon :icon="faTrashCan" />{{ translate('sets.removePart') }}
      </button>
    </div>
    <label class="flex w-fit cursor-pointer items-center gap-2 text-sm font-semibold">
      <input
        type="checkbox"
        class="size-5 accent-berry-600"
        :checked="isOptional"
        :disabled="isBusy"
        :aria-describedby="`${ids}-optional`"
        @change="emit('optional', ($event.target as HTMLInputElement).checked)"
      >
      {{ translate('sets.optionalLabel') }}
      <span
        :id="`${ids}-optional`"
        class="font-normal text-muted"
      >{{ translate('sets.optionalHint') }}</span>
    </label>
    <p class="text-xs font-semibold text-muted">
      {{ summary }}
    </p>
  </div>
</template>
