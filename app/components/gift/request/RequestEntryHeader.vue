<script setup lang="ts">
import { useI18n } from '~/composables/i18n'
import type { DraftEntry } from '~/utils/gift-request/draft'

/**
 * 16.14.0: the gift being described, read-only, at the top of its later screens: the first photo (the main one, else
 * the first other one; nothing without photos), its name, and where it is (an option, an item of a pack…).
 */
const props = defineProps<{ entry: DraftEntry, place?: string | null }>()
const { translate, describeGiftName } = useI18n()
const photoUrl = computed(() => props.entry.photos[0]?.url ?? null)
const name = computed(() => describeGiftName({ name: props.entry.values.name.trim() || (props.entry.values.kind === 'giftcard' ? props.entry.values.store.trim() : '') || null, kind: props.entry.values.kind }))
const KIND_EMOJI = { item: '🎁', money: '💵', giftcard: '💳' } as const
const quantity = computed(() => (props.entry.values.kind === 'item' && props.entry.values.quantity > 1 ? props.entry.values.quantity : null))
</script>

<template>
  <div class="glass-soft flex min-w-0 items-center gap-3 p-2.5 md:col-span-2">
    <img
      v-if="photoUrl"
      :src="photoUrl"
      alt=""
      class="size-14 shrink-0 rounded-xl object-cover sm:size-16"
    >
    <span
      v-else-if="entry.values.kind !== 'item'"
      class="grid size-14 shrink-0 place-items-center rounded-xl bg-surface-soft text-2xl sm:size-16"
      aria-hidden="true"
    >{{ KIND_EMOJI[entry.values.kind] }}</span>
    <span class="min-w-0">
      <span class="block break-words font-bold leading-snug">{{ name }}<span v-if="quantity"> × {{ quantity }}</span></span>
      <span class="hint block">{{ place ? `${place} · ` : '' }}{{ translate('giftRequest.entered') }}</span>
    </span>
  </div>
</template>
