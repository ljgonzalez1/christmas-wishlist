<script setup lang="ts">
import { faTrashCan } from '@fortawesome/free-solid-svg-icons'
import type { GiftKind } from '#shared/constants/statuses'
import { useI18n } from '~/composables/i18n'
import type { DraftEntry, DraftGroup } from '~/utils/gift-request/draft'

/**
 * 16.14.0: what a pack (or one of its groups) holds, in order: each gift with its picture, name and what it is (units,
 * price or amount), marked when it may be missing or is not finished; each group with its rule. Every one may be
 * opened again, moved or taken out; below, what can be added (money once per container; groups only in the pack).
 */
type ContentItem = { entry: DraftEntry } | { group: DraftGroup }
defineProps<{ items: ContentItem[], canAddMoney: boolean, canAddGroup: boolean, describeEntry: (entry: DraftEntry) => string }>()
const emit = defineEmits<{ add: [kind: GiftKind], addGroup: [], open: [key: string], remove: [key: string], move: [key: string, step: -1 | 1] }>()
const { translate, formatMoney } = useI18n()
const KIND_EMOJI = { item: '🎁', money: '💵', giftcard: '💳' } as const

function describeFacts(entry: DraftEntry): string {
  const values = entry.values
  if (values.kind === 'item') return [values.quantity > 1 ? `× ${values.quantity}` : '', values.price !== null ? formatMoney(values.price) : ''].filter(Boolean).join(' · ')
  if (entry.amountChoice === 'surprise') return translate('giftRequest.amountSurprise')
  return values.amountMax !== null ? translate('giftDetail.moneyRange', { min: formatMoney(values.amountMin ?? 0), max: formatMoney(values.amountMax) }) : ''
}

function describeRule(group: DraftGroup): string {
  const rule = group.rule
  if (rule.mode === 'all') return rule.sets > 1 ? translate('giftRequest.ruleAllSets', { count: rule.sets }) : translate('giftRequest.ruleAll')
  return translate(rule.repeat && rule.picks > 1 ? 'giftRequest.ruleChooseRepeat' : 'giftRequest.ruleChoose', { count: rule.picks })
}

function readKey(item: ContentItem): string {
  return 'entry' in item ? item.entry.key : item.group.key
}

function readName(item: ContentItem, describe: (entry: DraftEntry) => string): string {
  return 'entry' in item ? describe(item.entry) : item.group.label.trim() || translate('giftRequest.unnamedGroup')
}
</script>

<template>
  <div class="grid gap-2 md:col-span-2">
    <p class="label">
      {{ translate('giftRequest.contents') }}
    </p>
    <p
      v-if="!items.length"
      class="hint"
    >
      {{ translate('giftRequest.emptyContents') }}
    </p>
    <ol
      v-else
      class="grid gap-2"
    >
      <li
        v-for="(item, index) in items"
        :key="readKey(item)"
        class="glass-soft flex min-w-0 items-center gap-2.5 p-2"
      >
        <OptionOrderButtons
          :name="readName(item, describeEntry)"
          :is-first="index === 0"
          :is-last="index === items.length - 1"
          :disabled="false"
          @move="step => emit('move', readKey(item), step)"
        />
        <img
          v-if="'entry' in item && item.entry.photos[0]"
          :src="item.entry.photos[0].url"
          alt=""
          class="size-12 shrink-0 rounded-xl object-cover"
        >
        <span
          v-else
          class="grid size-12 shrink-0 place-items-center rounded-xl bg-surface-soft text-xl"
          aria-hidden="true"
        >{{ 'entry' in item ? KIND_EMOJI[item.entry.values.kind] : '🗂️' }}</span>
        <span class="min-w-0 flex-1">
          <span class="block break-words font-bold leading-snug">{{ readName(item, describeEntry) }}</span>
          <span class="hint block">{{ 'entry' in item ? describeFacts(item.entry) : translate('giftRequest.groupSummary', { count: item.group.entries.length, rule: describeRule(item.group) }) }}</span>
          <span class="flex flex-wrap gap-1 pt-0.5">
            <span
              v-if="'entry' in item ? !item.entry.isDone : false"
              class="chip text-xs text-bad"
            >{{ translate('giftRequest.unfinished') }}</span>
            <span
              v-if="'entry' in item ? item.entry.isOptional : item.group.isOptional"
              class="chip text-xs"
            >{{ translate('giftRequest.maybe') }}</span>
          </span>
        </span>
        <span class="flex shrink-0 flex-wrap justify-end gap-1">
          <button
            type="button"
            class="btn btn-ghost btn-sm"
            :aria-label="translate('giftRequest.editLabel', { name: readName(item, describeEntry) })"
            @click="emit('open', readKey(item))"
          >
            {{ translate('giftRequest.edit') }}
          </button>
          <button
            type="button"
            class="btn btn-ghost btn-sm text-bad"
            :aria-label="translate('giftRequest.removeLabel', { name: readName(item, describeEntry) })"
            :title="translate('giftRequest.removeLabel', { name: readName(item, describeEntry) })"
            @click="emit('remove', readKey(item))"
          >
            <FaIcon :icon="faTrashCan" />
          </button>
        </span>
      </li>
    </ol>
    <RequestAddButtons
      :can-add-money="canAddMoney"
      :can-add-group="canAddGroup"
      @add="kind => emit('add', kind)"
      @add-group="emit('addGroup')"
    />
  </div>
</template>
