<script setup lang="ts">
import { useI18n } from '~/composables/i18n'

/**
 * How much the person wants it, as stars, wherever a gift is shown: from 2 stars up ("I want it" and "I want it very
 * much"); 1 star ("I'd like it") is the quiet default and shows nothing.
 */
const props = defineProps<{ priority: number }>()
const { translate } = useI18n()
const level = computed(() => (props.priority >= 3 ? 3 : props.priority === 2 ? 2 : null))
</script>

<template>
  <span
    v-if="level"
    class="chip shrink-0 font-bold"
    :class="level === 3 ? 'border-gold-400 bg-gold-300 text-night' : 'border-gold-400/70 bg-surface/90 text-night dark:text-current'"
    :title="translate(`priority.p${level}`)"
  ><span aria-hidden="true">{{ translate(`priority.stars${level}`) }}</span><span class="sr-only">{{ translate(`priority.p${level}`) }}</span></span>
</template>
