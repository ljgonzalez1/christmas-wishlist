<script setup lang="ts">
import { useGiftFieldModes } from '~/composables/gift-field-modes'
import { useI18n } from '~/composables/i18n'
import { useSiteSettings } from '~/composables/site-settings'
import type { ChoiceCard } from '~/utils/gift-request/choice-card'
import type { AmountChoice, DraftEntry } from '~/utils/gift-request/draft'
import { readSurpriseRange } from '~/utils/gift-request/requests'
import { isAmountChoiceAsked } from '~/utils/gift-request/visibility'

/**
 * 16.14.0: "¿Cómo definir el monto?" for money and gift cards: "Sorpréndeme" (no amount fields: whoever gives chooses,
 * up to the starting maximum) or a range (the minimum as the admin set it, the maximum always). Hidden by the admin,
 * the range is always asked.
 */
const props = defineProps<{ entry: DraftEntry, errors: Record<string, string> }>()
const { translate, formatMoney } = useI18n()
const settings = useSiteSettings()
const kind = computed(() => props.entry.values.kind)
const { isShown, isRequired } = useGiftFieldModes(() => kind.value)
const values = toRef(props.entry, 'values')
const isChoiceAsked = computed(() => isAmountChoiceAsked(settings.value))
const choice = computed<AmountChoice>({
  get: () => (isChoiceAsked.value ? props.entry.amountChoice : 'range'),
  set: next => Object.assign(props.entry, { amountChoice: next }),
})
/** With no starting maximum for the kind, the giver's amount has no limit but the list's highest amount */
const surpriseHint = computed(() => {
  const max = readSurpriseRange(settings.value, kind.value).max
  return max >= settings.value.amountLimits.maximum ? translate('giftRequest.amountSurpriseOpen') : translate('giftRequest.amountSurpriseHint', { max: formatMoney(max) })
})
const cards = computed<ChoiceCard<AmountChoice>[]>(() => [
  { value: 'surprise', title: translate('giftRequest.amountSurprise'), hint: surpriseHint.value, emoji: '🎉' },
  { value: 'range', title: translate('giftRequest.amountRange'), hint: translate('giftRequest.amountRangeHint'), emoji: '📏' },
])
</script>

<template>
  <RequestChoiceCards
    v-if="isChoiceAsked"
    v-model="choice"
    :legend="translate('giftRequest.amountChoice')"
    :cards="cards"
  />
  <MoneyRangeFields
    v-if="choice === 'range'"
    v-model:minimum="values.amountMin"
    v-model:maximum="values.amountMax"
    :kind="kind"
    :is-minimum-shown="isShown('amountMin')"
    :is-minimum-required="isRequired('amountMin')"
    :errors="errors"
  />
</template>
