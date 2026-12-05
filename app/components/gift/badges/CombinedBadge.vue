<script setup lang="ts">
import { faGifts } from '@fortawesome/free-solid-svg-icons'

/**
 * The small marker of a combined gift (16.9.0): the gifts icon and its text, on cards, rows and details. 16.14.0: it
 * never grows wider than its place (a narrow card shortens the text with "…"); the full text, when given, as tooltip.
 */
defineProps<{ text: string, fullText?: string }>()
</script>

<template>
  <span
    class="ln-badge ln-badge-count inline-flex max-w-full items-center gap-1"
    :title="fullText"
  >
    <FaIcon
      :icon="faGifts"
      class="text-gold-500"
    /><span class="min-w-0 truncate">{{ text }}</span>
  </span>
</template>
