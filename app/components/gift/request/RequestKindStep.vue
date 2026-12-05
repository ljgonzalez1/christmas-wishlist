<script setup lang="ts">
import type { GiftKind } from '#shared/constants/statuses'
import type { GiftRequestState } from '~/composables/gift-request'
import { useI18n } from '~/composables/i18n'
import type { ChoiceCard } from '~/utils/gift-request/choice-card'
import { readModeKind, type RequestMode } from '~/utils/gift-request/draft'

/**
 * 16.14.0: the first screen: a gift, money or a gift card (each with its picture, title and meaning) and, in the
 * same screen, how: a gift simple, one among several options or a pack; one gift card or one among several.
 */
const props = defineProps<{ state: GiftRequestState }>()
const { translate } = useI18n()
const draft = props.state.draft

const kind = computed<GiftKind>({
  get: () => readModeKind(draft.mode),
  set: (next) => {
    if (next !== readModeKind(draft.mode)) props.state.chooseMode(next === 'money' ? 'money' : next === 'giftcard' ? 'card' : 'single')
  },
})
const itemMode = computed<RequestMode>({
  get: () => draft.mode,
  set: next => props.state.chooseMode(next),
})
const cardMode = computed<RequestMode>({
  get: () => draft.mode,
  set: next => props.state.chooseMode(next),
})

const kindCards = computed<ChoiceCard<GiftKind>[]>(() => [
  { value: 'item', title: translate('giftRequest.kind.item'), hint: translate('giftRequest.kind.itemHint'), emoji: '🎁' },
  { value: 'money', title: translate('giftRequest.kind.money'), hint: translate('giftRequest.kind.moneyHint'), emoji: '💵' },
  { value: 'giftcard', title: translate('giftRequest.kind.card'), hint: translate('giftRequest.kind.cardHint'), emoji: '💳' },
])
const itemCards = computed<ChoiceCard<RequestMode>[]>(() => (['single', 'options', 'pack'] as const).map(mode => ({
  value: mode, title: translate(`giftRequest.itemMode.${mode}`), hint: translate(`giftRequest.itemMode.${mode}Hint`),
})))
const cardCards = computed<ChoiceCard<RequestMode>[]>(() => [
  { value: 'card', title: translate('giftRequest.cardMode.single'), hint: translate('giftRequest.cardMode.singleHint') },
  { value: 'cards', title: translate('giftRequest.cardMode.several'), hint: translate('giftRequest.cardMode.severalHint') },
])
</script>

<template>
  <RequestChoiceCards
    v-model="kind"
    :legend="translate('giftRequest.kind.label')"
    :cards="kindCards"
    :columns="3"
  />
  <RequestChoiceCards
    v-if="kind === 'item'"
    v-model="itemMode"
    :legend="translate('giftRequest.itemMode.label')"
    :cards="itemCards"
    :columns="3"
  />
  <RequestChoiceCards
    v-else-if="kind === 'giftcard'"
    v-model="cardMode"
    :legend="translate('giftRequest.cardMode.label')"
    :cards="cardCards"
  />
</template>
