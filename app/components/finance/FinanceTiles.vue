<script setup lang="ts">
import type { FinanceTile, TileTone } from '~/composables/finance-charts'
import { useI18n } from '~/composables/i18n'

/** Balance, gift spend, income and expenses at a glance. */
defineProps<{ tiles: FinanceTile[] }>()
const { translate, formatMoney } = useI18n()
const TONE_CLASSES: Record<TileTone, string> = { good: 'text-ok', bad: 'text-bad', neutral: '' }
</script>

<template>
  <section
    class="ln-stagger grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4"
    :aria-label="translate('finance.summary')"
  >
    <div
      v-for="tile in tiles"
      :key="tile.key"
      class="glass grid min-w-0 content-start gap-1 p-2.5 sm:p-4"
    >
      <p class="text-sm font-semibold text-muted">
        {{ tile.label }}
      </p>
      <p
        class="break-words text-[clamp(1.1rem,0.9rem+1.6vw,2rem)] font-extrabold leading-tight tabular-nums"
        :class="TONE_CLASSES[tile.tone]"
      >
        {{ formatMoney(tile.value) }}
      </p>
      <p class="text-xs text-muted">
        <span
          v-if="tile.tone === 'bad'"
          aria-hidden="true"
        >⚠ </span>{{ tile.hint }}
      </p>
    </div>
  </section>
</template>
