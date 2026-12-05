<script setup lang="ts">
import { useI18n } from '~/composables/i18n'
import type { DraftEntry } from '~/utils/gift-request/draft'

/**
 * 16.14.0: one gift of the request, read-only, in the final review: its picture, name and what was entered (units,
 * price or amount, shops, size or model, photos), its stars, second-hand and whether it may be missing.
 */
const props = defineProps<{ entry: DraftEntry, name: string }>()
const { translate, formatMoney } = useI18n()
const KIND_EMOJI = { item: '🎁', money: '💵', giftcard: '💳' } as const

const facts = computed(() => {
  const values = props.entry.values
  const list: string[] = []
  if (values.kind === 'item') {
    if (values.quantity > 1) list.push(`× ${values.quantity}`)
    if (values.price !== null) list.push(formatMoney(values.price))
    if (values.salePrice !== null) list.push(`${translate('giftForm.salePrice')}: ${formatMoney(values.salePrice)}`)
    list.push(...[values.store, props.entry.hasSecondStore ? values.altStore : ''].map(text => text.trim()).filter(Boolean))
    if (values.variant.trim()) list.push(values.variant.trim())
    if (props.entry.photos.length) list.push(translate('giftRequest.photosNote', { count: props.entry.photos.length }))
  }
  else {
    if (values.kind === 'giftcard' && values.store.trim()) list.push(values.store.trim())
    list.push(props.entry.amountChoice === 'surprise'
      ? translate('giftRequest.amountSurprise')
      : translate('giftDetail.moneyRange', { min: formatMoney(values.amountMin ?? 0), max: formatMoney(values.amountMax) }))
  }
  return list
})
</script>

<template>
  <li class="glass-soft flex min-w-0 items-center gap-3 p-2">
    <img
      v-if="entry.photos[0]"
      :src="entry.photos[0].url"
      alt=""
      class="size-12 shrink-0 rounded-xl object-cover"
    >
    <span
      v-else
      class="grid size-12 shrink-0 place-items-center rounded-xl bg-surface-soft text-xl"
      aria-hidden="true"
    >{{ KIND_EMOJI[entry.values.kind] }}</span>
    <span class="min-w-0 flex-1">
      <span class="block break-words font-bold leading-snug">{{ name }}</span>
      <span class="hint block break-words">{{ facts.join(' · ') }}</span>
    </span>
    <span class="flex shrink-0 flex-col items-end gap-1">
      <StarsBadge :priority="entry.values.priority" />
      <SecondhandBadge v-if="entry.values.kind === 'item' && entry.values.secondhandOk" />
      <span
        v-if="entry.isOptional"
        class="chip text-xs"
      >{{ translate('giftRequest.maybe') }}</span>
    </span>
  </li>
</template>
