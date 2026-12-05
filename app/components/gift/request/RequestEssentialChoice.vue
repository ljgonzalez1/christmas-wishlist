<script setup lang="ts">
import { useI18n } from '~/composables/i18n'
import type { ChoiceCard } from '~/utils/gift-request/choice-card'

/** 16.14.0: "¿Es indispensable?" for a gift or a group of a pack: included, or "I would like it, but it may be missing". */
const isOptional = defineModel<boolean>({ required: true })
const { translate } = useI18n()
const cards = computed<ChoiceCard<boolean>[]>(() => [
  { value: false, title: translate('giftRequest.included') },
  { value: true, title: translate('giftRequest.optionalHint') },
])
</script>

<template>
  <RequestChoiceCards
    v-model="isOptional"
    :legend="translate('giftRequest.essentialLabel')"
    :cards="cards"
  />
</template>
