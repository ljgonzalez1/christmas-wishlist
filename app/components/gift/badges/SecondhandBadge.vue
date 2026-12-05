<script setup lang="ts">
import { faRecycle } from '@fortawesome/free-solid-svg-icons'
import { useI18n } from '~/composables/i18n'

/** "Second-hand is fine": the recycling symbol on a plate like the stars' (16.4), green instead of gold. */
withDefaults(defineProps<{ size?: 'sm' | 'md' }>(), { size: 'md' })
const { translate } = useI18n()
const label = computed(() => translate('gift.secondhand'))
const recyclePath = Array.isArray(faRecycle.icon[4]) ? faRecycle.icon[4].join(' ') : faRecycle.icon[4]
</script>

<template>
  <span
    class="ln-badge ln-badge-reuse"
    :class="{ 'ln-badge-sm': size === 'sm' }"
    role="img"
    :aria-label="label"
    :title="label"
  >
    <svg
      class="ln-reuse"
      viewBox="0 0 512 512"
      aria-hidden="true"
      focusable="false"
    >
      <path
        :d="recyclePath"
        fill="currentColor"
      />
    </svg>
  </span>
</template>
