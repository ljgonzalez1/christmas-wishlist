<script setup lang="ts">
import { useI18n } from '~/composables/i18n'

/**
 * When a gift was created, with the time (16.11.1): in a group of options and in a combined gift, so two elements
 * with the same name (or a copy saved twice) can be told apart. Same text on the server and in the browser (the
 * site's time zone).
 */
defineProps<{ createdAt: string }>()
const { translate, formatShortDateTime } = useI18n()
</script>

<template>
  <p class="whitespace-nowrap text-xs text-muted tabular-nums">
    <time :datetime="createdAt">{{ translate('gift.createdOn', { date: formatShortDateTime(createdAt) }) }}</time>
  </p>
</template>
