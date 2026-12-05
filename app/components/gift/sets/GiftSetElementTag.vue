<script setup lang="ts">
import type { Gift } from '#shared/contracts/gift'
import { useI18n } from '~/composables/i18n'

/**
 * One element in the combined gift's editor (16.11.1): its photo, its name and when it was created, so elements with
 * the same name can be told apart. Missing (already gone from the list): just "…".
 */
const props = defineProps<{ gift: Gift | undefined, isRemoved?: boolean }>()
const { describeGiftName } = useI18n()
const name = computed(() => (props.gift ? describeGiftName(props.gift) : '…'))
</script>

<template>
  <span class="flex min-w-40 flex-1 basis-48 items-center gap-2">
    <span class="size-11 shrink-0 overflow-hidden rounded-lg bg-surface-soft shadow-sm">
      <GiftPhoto
        v-if="gift"
        :url="gift.photoUrl"
        :is-fixed-picture="gift.kind !== 'item'"
        :name="name"
        decorative
        class="size-full"
      />
    </span>
    <span class="min-w-0">
      <span
        class="block font-semibold leading-snug [overflow-wrap:anywhere]"
        :class="{ 'line-through decoration-bad/70': isRemoved }"
      >{{ name }}</span>
      <GiftCreatedLine
        v-if="gift"
        :created-at="gift.createdAt"
      />
    </span>
  </span>
</template>
