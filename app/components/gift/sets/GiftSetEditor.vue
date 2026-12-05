<script setup lang="ts">
import type { Gift } from '#shared/contracts/gift'
import type { SetStructureInput } from '#shared/validation/gift-sets'
import { useConfirmDialog } from '~/composables/confirm-dialog'
import { useI18n } from '~/composables/i18n'
import type { SetPart } from '~/utils/gift-sets'
import {
  buildStructure, createDraft, decodeDraftTarget, listDraftPartGifts, moveDraftAlternative, moveDraftElement, moveDraftGift, moveDraftPart,
  removeDraftGifts, type DraftPart,
} from '~/utils/gift-set-draft'

/**
 * How the owner makes a combined gift (16.8.0; alternatives with units: 16.9.0): its parts in order and their names;
 * in each part its alternatives — one element, or several sharing the units ("3 among B and C") — with their units;
 * how many alternatives a choice gives (at least one). Also turning it back into options. 16.10.3: the choices of a
 * part and the elements sharing one are reordered with arrows, and elements or whole parts are taken out (deleted
 * when saved, after a confirmation; refused while somebody gives the set). Saved at once by the parent. 16.11.1: every
 * element shows its photo, name and when it was created (GiftSetElementTag), the minimum, maximum and units say so
 * on screen, and a part may be optional (GiftSetEditorPartHead), as long as one part always goes.
 */
const props = defineProps<{ parts: SetPart[], isBusy: boolean, canRemove: boolean }>()
const emit = defineEmits<{ save: [structure: SetStructureInput], cancel: [] }>()
const { translate } = useI18n()
const { requestConfirmation } = useConfirmDialog()
const elements = computed<ReadonlyMap<string, Gift>>(() => new Map(props.parts.flatMap(part => part.alternatives.flatMap(alternative => alternative.elements)).map(element => [element.id, element] as const)))
const draft = ref<DraftPart[]>(createDraft(props.parts))
/** Elements taken out, deleted when saved (they can be put back until then) */
const removed = ref<string[]>([])
/** 16.11.1: a combined gift keeps at least one part that always goes */
const hasRequiredPart = computed(() => !draft.value.length || draft.value.some(part => part.pickMin > 0))

function setPicks(part: DraftPart, field: 'pickMin' | 'pickMax', value: number): void {
  part[field] = value
  if (part.pickMin > part.pickMax) {
    if (field === 'pickMin') part.pickMax = part.pickMin
    else part.pickMin = part.pickMax
  }
}

/** 16.11.1: optional — the giver may leave the part out (it asks for 0 at least); back to required, for 1. */
function setOptional(part: DraftPart, isOptional: boolean): void {
  part.pickMin = isOptional ? 0 : 1
  part.pickMax = Math.max(1, part.pickMax)
}

function takeOut(giftIds: string[]): void {
  draft.value = removeDraftGifts(draft.value, giftIds)
  removed.value = [...removed.value, ...giftIds.filter(id => !removed.value.includes(id))]
}

/** Back in the set, as a part of its own at the end (it can be moved from there). */
function putBack(giftId: string): void {
  removed.value = removed.value.filter(id => id !== giftId)
  draft.value = moveDraftElement(draft.value, giftId, { kind: 'newPart' })
}

async function saveDraft(): Promise<void> {
  if (removed.value.length) {
    const isConfirmed = await requestConfirmation({
      title: translate('sets.removeConfirmTitle'),
      message: draft.value.length ? translate('sets.removeConfirmMessage', { count: removed.value.length }) : translate('sets.removeAllMessage'),
      confirmLabel: translate('sets.removeConfirm'), isDanger: true,
    })
    if (!isConfirmed) return
  }
  emit('save', buildStructure(draft.value, removed.value))
}
</script>

<template>
  <div class="grid gap-2">
    <p class="hint">
      {{ translate('sets.editorHint') }}
    </p>
    <ol class="grid gap-2">
      <li
        v-for="(part, index) in draft"
        :key="part.key"
        class="glass-soft grid gap-2 p-2.5"
      >
        <GiftSetEditorPartHead
          :part="part"
          :index="index"
          :count="draft.length"
          :is-busy="isBusy"
          :can-remove="canRemove"
          @move="step => draft = moveDraftPart(draft, index, step)"
          @label="value => part.label = value"
          @picks="(field, value) => setPicks(part, field, value)"
          @optional="isOptional => setOptional(part, isOptional)"
          @remove="takeOut(listDraftPartGifts(part))"
        />
        <GiftSetEditorChoice
          v-for="(alternative, alternativeIndex) in part.alternatives"
          :key="alternative.key"
          :draft="draft"
          :part="part"
          :part-index="index"
          :alternative="alternative"
          :index="alternativeIndex"
          :elements="elements"
          :is-busy="isBusy"
          :can-remove="canRemove"
          @move-choice="step => draft = moveDraftAlternative(draft, part.key, alternativeIndex, step)"
          @move-gift="(giftIndex, step) => draft = moveDraftGift(draft, alternative.key, giftIndex, step)"
          @move-to="(giftId, value) => draft = moveDraftElement(draft, giftId, decodeDraftTarget(value))"
          @units="value => alternative.units = value"
          @remove="giftId => takeOut([giftId])"
        />
      </li>
    </ol>
    <GiftSetRemovedList
      :gift-ids="removed"
      :elements="elements"
      :is-busy="isBusy"
      @put-back="putBack"
    />
    <p
      v-if="!hasRequiredPart"
      class="text-sm font-semibold text-bad"
      role="alert"
    >
      {{ translate('sets.needsRequired') }}
    </p>
    <div class="flex flex-wrap justify-between gap-2">
      <button
        type="button"
        class="btn btn-ghost btn-sm"
        :disabled="isBusy || removed.length > 0"
        @click="emit('save', { kind: 'options', parts: [] })"
      >
        {{ translate('sets.toOptions') }}
      </button>
      <span class="flex flex-wrap gap-2">
        <button
          type="button"
          class="btn btn-ghost btn-sm"
          @click="emit('cancel')"
        >{{ translate('common.cancel') }}</button>
        <button
          type="button"
          class="btn btn-sm"
          :class="removed.length ? 'btn-danger' : 'btn-primary'"
          :disabled="isBusy || !hasRequiredPart"
          @click="saveDraft"
        >{{ removed.length ? translate('sets.saveRemoving', { count: removed.length }) : translate('sets.saveStructure') }}</button>
      </span>
    </div>
  </div>
</template>
