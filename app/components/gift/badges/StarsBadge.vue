<script setup lang="ts">
import { faStar } from '@fortawesome/free-solid-svg-icons'
import { useI18n } from '~/composables/i18n'

/**
 * How much the person wants a gift, wherever it is listed (16.4): 1 to 3 stars, half over one another, on a small
 * rounded plate exactly as wide as they are. The plate is translucent (≈ 80 %) and blurs what is behind it; the stars
 * are solid. Colours and edges follow the light and dark themes (main.css, .ln-badge). The gift's details keep their
 * own stars and text (PriorityStars).
 */
const props = withDefaults(defineProps<{ priority: number, size?: 'sm' | 'md' }>(), { size: 'md' })
const { translate } = useI18n()
const LEVELS = [1, 2, 3] as const
const level = computed(() => LEVELS[Math.min(LEVELS.length, Math.max(1, Math.round(props.priority) || 1)) - 1] ?? 1)
const label = computed(() => translate(`priority.p${level.value}`))
const starPath = Array.isArray(faStar.icon[4]) ? faStar.icon[4].join(' ') : faStar.icon[4]
</script>

<template>
  <span
    class="ln-badge ln-badge-stars"
    :class="{ 'ln-badge-sm': size === 'sm' }"
    role="img"
    :aria-label="label"
    :title="label"
  >
    <svg
      v-for="index in level"
      :key="index"
      class="ln-star"
      viewBox="-8 -52 592 568"
      aria-hidden="true"
      focusable="false"
    >
      <path :d="starPath" />
    </svg>
  </span>
</template>
