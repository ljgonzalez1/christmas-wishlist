<script setup lang="ts">
import type { BudgetMarker } from '~/composables/budget-status'

/**
 * A small dot on the "Reservations" tab while the member has a budget: green within it, amber when little is left,
 * red (with "!") over it. The label is read by screen readers and shown on hover.
 */
defineProps<{ marker: BudgetMarker, floating?: boolean }>()
const TONE_CLASSES = { ok: 'bg-ok', warn: 'bg-warn', bad: 'bg-bad text-white' } as const
</script>

<template>
  <span
    class="ln-budget-marker"
    :class="[TONE_CLASSES[marker.tone], floating ? 'ln-budget-marker-floating' : '', marker.tone === 'bad' ? 'ln-budget-marker-alert' : '']"
    :title="marker.label"
    :data-tone="marker.tone"
  >
    <span
      v-if="marker.tone === 'bad'"
      aria-hidden="true"
    >!</span>
    <span class="sr-only">{{ marker.label }}</span>
  </span>
</template>
