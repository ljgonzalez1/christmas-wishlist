<script setup lang="ts">
import type { Gift } from '#shared/contracts/gift'
import { groupGiftEntries } from '~/utils/gift-entries'

/** Gift cards in a responsive grid (two narrow columns on phones); a group's options share one card. */
const props = withDefaults(defineProps<{ gifts: Gift[], showOwner?: boolean }>(), { showOwner: false })
const entries = computed(() => groupGiftEntries(props.gifts))
</script>

<template>
  <div class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,9rem),1fr))] gap-2 sm:grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))] sm:gap-4">
    <template
      v-for="entry in entries"
      :key="entry.key"
    >
      <GiftCard
        v-if="entry.kind === 'gift'"
        :gift="entry.gift"
        :show-owner="showOwner"
      />
      <GiftGroupCard
        v-else
        :group="entry.group"
        :options="entry.options"
        :show-owner="showOwner"
      />
    </template>
  </div>
</template>
