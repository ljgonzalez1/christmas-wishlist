<script setup lang="ts">
import { faTrashCan } from '@fortawesome/free-solid-svg-icons'
import type { Gift } from '#shared/contracts/gift'
import { SET_UNITS_MAX } from '#shared/validation/gift-sets'
import { useI18n } from '~/composables/i18n'
import { encodeDraftTarget, type DraftAlternative, type DraftPart } from '~/utils/gift-set-draft'

/**
 * One alternative of a part in the combined gift's editor (16.9.0; 16.10.3: its own up/down inside the part, up/down
 * for the elements sharing it, and "take out" for each element): its units and its elements, each one movable to
 * another alternative, a new one, another part or a part of its own. 16.11.1: each element with its photo, name and
 * when it was created.
 */
const props = defineProps<{
  draft: DraftPart[]
  part: DraftPart
  partIndex: number
  alternative: DraftAlternative
  index: number
  elements: ReadonlyMap<string, Gift>
  isBusy: boolean
  canRemove: boolean
}>()
const emit = defineEmits<{
  moveChoice: [step: -1 | 1]
  moveGift: [index: number, step: -1 | 1]
  moveTo: [giftId: string, value: string]
  units: [value: number]
  remove: [giftId: string]
}>()
const { translate, describeGiftName } = useI18n()
const ids = useId()
const isChoice = computed(() => props.part.alternatives.length > 1)
const title = computed(() => (isChoice.value ? translate('sets.alternativeNumber', { number: props.index + 1 }) : translate('sets.whatGoes')))

function describePart(target: DraftPart, targetIndex: number): string {
  return target.label.trim() || translate('sets.partNumber', { number: targetIndex + 1 })
}

function describeElement(giftId: string): string {
  const gift = props.elements.get(giftId)
  return gift ? describeGiftName(gift) : '…'
}

function describeTogether(other: DraftAlternative): string {
  return other.giftIds.map(describeElement).join(', ')
}
</script>

<template>
  <div class="grid gap-1.5 rounded-xl border border-line-soft p-2">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <span class="flex items-center gap-2">
        <OptionOrderButtons
          v-if="isChoice"
          :name="title"
          :is-first="index === 0"
          :is-last="index === part.alternatives.length - 1"
          :disabled="isBusy"
          @move="step => emit('moveChoice', step)"
        />
        <span class="text-sm font-bold">{{ title }}</span>
      </span>
      <span class="flex flex-wrap items-center gap-2">
        <label
          :for="`${ids}-units`"
          class="text-xs font-semibold text-muted"
        >{{ alternative.giftIds.length > 1 ? translate('sets.unitsShared') : translate('sets.unitsLabel') }}</label>
        <UnitsStepper
          :id="`${ids}-units`"
          :model-value="alternative.units"
          :min="1"
          :max="SET_UNITS_MAX"
          @update:model-value="value => emit('units', value)"
        />
      </span>
    </div>
    <ul class="grid gap-1">
      <li
        v-for="(giftId, giftIndex) in alternative.giftIds"
        :key="giftId"
        class="flex flex-wrap items-center gap-2 text-sm"
      >
        <OptionOrderButtons
          v-if="alternative.giftIds.length > 1"
          :name="describeElement(giftId)"
          :is-first="giftIndex === 0"
          :is-last="giftIndex === alternative.giftIds.length - 1"
          :disabled="isBusy"
          @move="step => emit('moveGift', giftIndex, step)"
        />
        <GiftSetElementTag :gift="elements.get(giftId)" />
        <select
          class="input w-auto max-w-full py-1 text-sm"
          :aria-label="translate('sets.moveTo', { name: describeElement(giftId) })"
          :value="encodeDraftTarget({ kind: 'alternative', key: alternative.key })"
          @change="emit('moveTo', giftId, ($event.target as HTMLSelectElement).value)"
        >
          <option :value="encodeDraftTarget({ kind: 'alternative', key: alternative.key })">
            {{ translate('sets.stayHere') }}
          </option>
          <template
            v-for="other in part.alternatives"
            :key="other.key"
          >
            <option
              v-if="other.key !== alternative.key"
              :value="encodeDraftTarget({ kind: 'alternative', key: other.key })"
            >
              {{ translate('sets.shareWith', { names: describeTogether(other) }) }}
            </option>
          </template>
          <option
            v-if="alternative.giftIds.length > 1"
            :value="encodeDraftTarget({ kind: 'newAlternative', partKey: part.key })"
          >
            {{ translate('sets.ownAlternative') }}
          </option>
          <template
            v-for="(target, targetIndex) in draft"
            :key="target.key"
          >
            <option
              v-if="target.key !== part.key"
              :value="encodeDraftTarget({ kind: 'newAlternative', partKey: target.key })"
            >
              {{ translate('sets.joinPart', { part: describePart(target, targetIndex) }) }}
            </option>
          </template>
          <option value="part">
            {{ translate('sets.ownPart') }}
          </option>
        </select>
        <button
          v-if="canRemove"
          type="button"
          class="btn btn-ghost btn-sm text-bad"
          :disabled="isBusy"
          :aria-label="translate('sets.removeElementLabel', { name: describeElement(giftId) })"
          :title="translate('sets.removeElementLabel', { name: describeElement(giftId) })"
          @click="emit('remove', giftId)"
        >
          <FaIcon :icon="faTrashCan" />
          <span class="max-sm:sr-only">{{ translate('sets.removeElement') }}</span>
        </button>
      </li>
    </ul>
  </div>
</template>
