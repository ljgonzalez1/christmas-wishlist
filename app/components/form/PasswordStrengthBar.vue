<script setup lang="ts">
import { TUNING } from '#shared/config/tuning'
import { STRENGTH_COLORS, type StrengthCategory } from '#shared/password/categories'
import type { PasswordEvaluation } from '#shared/password/evaluation-types'
import { useI18n } from '~/composables/i18n'

/**
 * The strength bar: its width is the score, its colour the category (the label always carries the meaning). Without
 * active heuristics there is no bar; a list hit ("leaked n times", "among the most common", "common") still shows.
 */
const props = defineProps<{ evaluation: PasswordEvaluation | null, isEvaluating: boolean, minCategory: StrengthCategory, admin: boolean, showsBar: boolean }>()
const { translate, translateMessage } = useI18n()
const MIN_VISIBLE_WIDTH = TUNING.appComponentsFormPasswordStrengthBar.MIN_VISIBLE_WIDTH
const score = computed(() => props.evaluation?.score ?? null)
const category = computed(() => props.evaluation?.category ?? null)
const reasons = computed(() => (props.evaluation?.reasons ?? []).map(translateMessage))
const barColor = computed(() => (category.value && props.evaluation?.complete ? STRENGTH_COLORS[category.value] : 'var(--color-muted)'))

const label = computed(() => {
  const evaluation = props.evaluation
  if (!evaluation) return props.isEvaluating ? translate('password.evaluating') : '—'
  const isBlocked = evaluation.checks.some(check => check.status === 'hit')
  if (!evaluation.complete && !isBlocked) return translate('password.incomplete')
  return category.value ? translate(`password.category.${category.value}`) : '—'
})
</script>

<template>
  <div class="grid gap-1.5">
    <template v-if="showsBar">
      <div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-sm">
        <span class="font-semibold">{{ translate('password.strength') }}: <span aria-live="polite">{{ label }}</span></span>
        <span class="text-muted">{{ translate('password.minimum', { category: translate(`password.category.${minCategory}`) }) }}</span>
      </div>
      <div
        class="h-2.5 overflow-hidden rounded-full bg-line-soft"
        role="meter"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-valuenow="Math.round(score ?? 0)"
        :aria-valuetext="label"
        :aria-label="translate('password.strength')"
      >
        <div
          class="h-full rounded-full transition-[width,background-color] duration-700 ease-out motion-reduce:transition-none"
          :style="{ width: `${Math.max(score ?? 0, MIN_VISIBLE_WIDTH)}%`, backgroundColor: barColor }"
        />
      </div>
    </template>
    <p
      v-for="reason in reasons"
      :key="reason"
      class="text-sm font-semibold"
      :class="admin ? 'text-warn' : 'text-bad'"
    >
      {{ reason }}
    </p>
  </div>
</template>
