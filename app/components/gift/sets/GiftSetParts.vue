<script setup lang="ts">
import { faTrashCan } from '@fortawesome/free-solid-svg-icons'
import type { Gift } from '#shared/contracts/gift'
import type { PartPicks } from '#shared/domain/gift-set-choice'
import { useI18n } from '~/composables/i18n'
import { isElementOffered, type SetAlternative, type SetPart } from '~/utils/gift-sets'

/**
 * A combined gift's parts in order (16.8.0; alternatives with units: 16.9.0): what is always included ("Incluye"), and
 * each choice ("Elige 1 de 2") between alternatives — one element ("5 × Lápiz A") or several sharing the units ("3 en
 * total entre: B, C", the giver says how many of each). Photos as in a group of options. The owner sees the same with
 * an edit button on every element (16.10.3: and one to take it out, while nobody gives the set). 16.11.1: each
 * element also says when it was created, and an optional part ("maybe D") is ticked or left out with checkboxes.
 */
const props = defineProps<{
  parts: SetPart[]
  shares: Record<string, number>
  readPicks: (part: SetPart) => PartPicks
  isChosen: (part: SetPart, alternative: SetAlternative) => boolean
  readShareLeft: (alternative: SetAlternative) => number
  canChoose: boolean
  canEdit: boolean
  /** 16.10.3: elements may be taken out (the owner, while nobody gives it as far as they know) */
  canRemove?: boolean
  /** 16.14.0: the amount the giver chose for each chosen money or gift card (for one unit) */
  amounts?: Readonly<Record<string, number | null>>
  amountIds?: readonly string[]
  isAmountValid?: (element: Gift) => boolean
}>()
const emit = defineEmits<{
  toggle: [part: SetPart, alternative: SetAlternative]
  share: [alternative: SetAlternative, giftId: string, units: number]
  edit: [element: Gift]
  detail: [element: Gift]
  /** 16.10.3: the owner takes one element out (deleted, while nobody gives the set) */
  remove: [element: Gift]
  amount: [giftId: string, amount: number | null]
}>()
const { translate, describeGiftName, describeGiftPrice } = useI18n()
const inputName = useId()

function describePart(part: SetPart): string {
  const picks = props.readPicks(part)
  if (picks.isIncluded) return translate('sets.included')
  if (picks.isOptional) {
    const isOne = picks.offered.length === 1
    // The owner reads what it is; a giver, what they may do
    if (!props.canChoose) return isOne ? translate('sets.optionalSummaryOne') : translate('sets.optionalSummary', { max: picks.max, total: picks.offered.length })
    return isOne ? translate('sets.optionalOne') : translate('sets.optionalUpTo', { max: picks.max, total: picks.offered.length })
  }
  const count = picks.min === picks.max ? String(picks.max) : `${picks.min}–${picks.max}`
  return translate('sets.chooseOf', { count, total: picks.offered.length })
}

function describeAlternative(alternative: SetAlternative): string {
  const names = alternative.elements.map(element => describeGiftName(element))
  if (names.length === 1) return translate('sets.unitsOf', { count: alternative.units, name: names[0] ?? '' })
  return translate('sets.unitsAmong', { count: alternative.units, names: names.join(', ') })
}

function isSelectable(part: SetPart, alternative: SetAlternative): boolean {
  return props.canChoose && !props.readPicks(part).isIncluded && props.readPicks(part).offered.includes(alternative.id)
}

function isSharing(part: SetPart, alternative: SetAlternative): boolean {
  return props.canChoose && alternative.elements.filter(isElementOffered).length > 1 && props.isChosen(part, alternative)
}

function isFull(part: SetPart, alternative: SetAlternative): boolean {
  const picks = props.readPicks(part)
  const chosen = part.alternatives.filter(candidate => props.isChosen(part, candidate)).length
  return !props.isChosen(part, alternative) && picks.max > 1 && chosen >= picks.max
}
</script>

<template>
  <ol class="grid gap-2">
    <li
      v-for="(part, partIndex) in parts"
      :key="part.id"
      class="glass-soft grid gap-2 p-2.5"
    >
      <p class="flex flex-wrap items-baseline gap-x-2 text-sm">
        <span class="font-mono font-bold text-muted">{{ partIndex + 1 }}.</span>
        <strong v-if="part.label">{{ part.label }}</strong>
        <span class="chip text-xs">{{ describePart(part) }}</span>
      </p>
      <div
        v-for="alternative in part.alternatives"
        :key="alternative.id"
        class="grid gap-1.5 rounded-xl p-1.5"
        :class="{ 'bg-berry-500/10 ring-1 ring-berry-600': canChoose && !readPicks(part).isIncluded && isChosen(part, alternative) }"
      >
        <label
          v-if="isSelectable(part, alternative)"
          class="flex cursor-pointer items-center gap-2 font-semibold"
        >
          <input
            :type="readPicks(part).max === 1 && !readPicks(part).isOptional ? 'radio' : 'checkbox'"
            :name="`${inputName}-${part.id}`"
            class="size-5 accent-berry-600"
            :checked="isChosen(part, alternative)"
            :disabled="isFull(part, alternative)"
            @change="emit('toggle', part, alternative)"
          >
          {{ describeAlternative(alternative) }}
        </label>
        <p
          v-else-if="alternative.units > 1 || alternative.elements.length > 1"
          class="text-sm font-semibold"
        >
          {{ describeAlternative(alternative) }}
        </p>
        <ul class="grid gap-1.5">
          <li
            v-for="element in alternative.elements"
            :key="element.id"
            class="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5"
          >
            <button
              type="button"
              class="size-14 shrink-0 overflow-hidden rounded-xl bg-surface-soft sm:size-20"
              :aria-label="translate('gift.viewDetails', { name: describeGiftName(element) })"
              @click="emit('detail', element)"
            >
              <GiftPhoto
                :url="element.photoUrl"
                :name="describeGiftName(element)"
                decorative
                class="size-full"
              />
            </button>
            <div class="min-w-32 flex-1 basis-32">
              <p class="break-words font-bold leading-snug">
                {{ describeGiftName(element) }}
              </p>
              <p class="break-words text-sm text-muted">
                {{ describeGiftPrice(element) }}<span v-if="element.variant"> · {{ element.variant }}</span><span v-if="element.store"> · {{ element.store }}</span>
              </p>
              <GiftCreatedLine :created-at="element.createdAt" />
              <p
                v-if="element.reservation?.reservedByMe"
                class="text-sm font-semibold text-ok"
              >
                {{ translate('sets.yoursUnits', { count: element.reservation.quantity }) }}
              </p>
            </div>
            <OptionBadges
              :priority="element.priority"
              :secondhand-ok="element.secondhandOk"
            />
            <span
              v-if="canEdit"
              class="flex shrink-0 flex-wrap justify-end gap-1"
            >
              <button
                type="button"
                class="btn btn-ghost btn-sm"
                @click="emit('edit', element)"
              >
                {{ translate('common.edit') }}
              </button>
              <button
                v-if="canRemove"
                type="button"
                class="btn btn-ghost btn-sm text-bad"
                :aria-label="translate('sets.removeElementLabel', { name: describeGiftName(element) })"
                :title="translate('sets.removeElementLabel', { name: describeGiftName(element) })"
                @click="emit('remove', element)"
              >
                <FaIcon :icon="faTrashCan" />
              </button>
            </span>
            <UnitsStepper
              v-else-if="isSharing(part, alternative) && isElementOffered(element)"
              :id="`${inputName}-${element.id}`"
              class="ml-auto shrink-0"
              :model-value="shares[element.id] ?? 0"
              :min="0"
              :max="alternative.units"
              :label="translate('groups.howMany', { name: describeGiftName(element) })"
              @update:model-value="count => emit('share', alternative, element.id, count)"
            />
            <span
              v-else-if="canChoose && readPicks(part).isIncluded"
              class="shrink-0 text-sm font-semibold text-ok"
            >✓ {{ translate('sets.includedShort') }}</span>
            <GiftSetAmountField
              v-if="canChoose && amountIds?.includes(element.id)"
              :model-value="amounts?.[element.id] ?? null"
              :element="element"
              :units="alternative.units"
              :is-valid="isAmountValid?.(element) ?? true"
              @update:model-value="(value: number | null) => emit('amount', element.id, value)"
            />
          </li>
        </ul>
        <p
          v-if="isSharing(part, alternative)"
          class="text-sm font-semibold"
          :class="readShareLeft(alternative) === 0 ? 'text-ok' : 'text-bad'"
          aria-live="polite"
        >
          {{ readShareLeft(alternative) === 0 ? translate('sets.shareDone') : translate('sets.shareLeft', { count: readShareLeft(alternative) }) }}
        </p>
      </div>
    </li>
  </ol>
</template>
