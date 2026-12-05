<script setup lang="ts">
import type { GiftRequestState } from '~/composables/gift-request'
import { useI18n } from '~/composables/i18n'
import type { DraftEntry, DraftGroup, ReceiveRule } from '~/utils/gift-request/draft'
import { listPackItems } from '~/utils/gift-request/pack-structure'

/**
 * 16.14.0: the final review (summary and disclaimer in one screen): everything asked for, read-only — a pack with its
 * rule, its gifts and its groups —, then "Importante: pedir no es recibir" with its box to tick. A single global
 * disclaimer, never one per gift.
 */
const props = defineProps<{ state: GiftRequestState, error: string | null, describeEntry: (entry: DraftEntry) => string }>()
const { translate } = useI18n()
const draft = props.state.draft
const isPack = computed(() => draft.mode === 'pack')
const packItems = computed(() => listPackItems(draft.pack))
const listTitle = computed(() => {
  if (draft.mode === 'options') return draft.options.choice === 'new' ? draft.options.name : ''
  return isPack.value ? draft.pack.name.trim() : ''
})

function describeRule(rule: ReceiveRule): string {
  if (rule.mode === 'all') return rule.sets > 1 ? translate('giftRequest.ruleAllSets', { count: rule.sets }) : translate('giftRequest.ruleAll')
  return translate(rule.repeat && rule.picks > 1 ? 'giftRequest.ruleChooseRepeat' : 'giftRequest.ruleChoose', { count: rule.picks })
}

function describeGroup(group: DraftGroup): string {
  return group.label.trim() || translate('giftRequest.unnamedGroup')
}
</script>

<template>
  <section class="grid gap-2 md:col-span-2">
    <h3 class="font-bold">
      {{ translate('giftRequest.summaryEach') }}<span v-if="listTitle"> · {{ listTitle }}</span>
    </h3>
    <p
      v-if="isPack"
      class="hint"
    >
      {{ translate('giftRequest.summaryRule', { rule: describeRule(draft.pack.rule) }) }}
    </p>
    <ul
      v-if="!isPack"
      class="grid gap-2"
    >
      <RequestSummaryRow
        v-for="entry in draft.mode === 'options' || draft.mode === 'cards' ? draft.entries : draft.entries.slice(0, 1)"
        :key="entry.key"
        :entry="entry"
        :name="describeEntry(entry)"
      />
    </ul>
    <ul
      v-else
      class="grid gap-2"
    >
      <template
        v-for="item in packItems"
        :key="'entry' in item ? item.entry.key : item.group.key"
      >
        <RequestSummaryRow
          v-if="'entry' in item"
          :entry="item.entry"
          :name="describeEntry(item.entry)"
        />
        <li
          v-else
          class="grid gap-2 rounded-2xl border-2 border-line p-2"
        >
          <p class="text-sm">
            <strong>{{ describeGroup(item.group) }}</strong> · {{ describeRule(item.group.rule) }}<span v-if="item.group.isOptional"> · {{ translate('giftRequest.maybe') }}</span>
          </p>
          <ul class="grid gap-2">
            <RequestSummaryRow
              v-for="entry in item.group.entries"
              :key="entry.key"
              :entry="entry"
              :name="describeEntry(entry)"
            />
          </ul>
        </li>
      </template>
    </ul>
  </section>
  <NoGuaranteeCheck
    v-model="draft.acknowledged"
    :error="error ?? undefined"
  />
</template>
