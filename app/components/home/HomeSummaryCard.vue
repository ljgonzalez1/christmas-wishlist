<script setup lang="ts">
import type { BudgetSummary } from '#shared/contracts/spending'
import { useI18n } from '~/composables/i18n'
import type { SeasonFigures } from '~/utils/gift-summary'

/**
 * The home page's season at a glance (16.10.0): how many gifts the member asked for, how many they give and to how
 * many people, what is still to buy and what is left of the budget, with the way to the summary table.
 */
interface SeasonTile {
  key: string
  label: string
  value: string
  hint: string
  tone: 'good' | 'bad' | 'neutral'
}

const props = defineProps<{ figures: SeasonFigures, budget: BudgetSummary | null, summaryPath: string }>()
const { translate, formatMoney, formatMoneyRange } = useI18n()
const TONE_CLASSES: Record<SeasonTile['tone'], string> = { good: 'text-ok', bad: 'text-bad', neutral: '' }

function pickRemainingTone(remaining: number | null): SeasonTile['tone'] {
  if (remaining === null) return 'neutral'
  return remaining < 0 ? 'bad' : 'good'
}
const tiles = computed<SeasonTile[]>(() => {
  const figures = props.figures
  const remaining = props.budget?.remaining ?? null
  return [
    { key: 'wishes', label: translate('summary.homeWishes'), value: translate('summary.homeWishesValue', { count: figures.wishCount }), hint: translate('summary.homeWishesHint', { total: formatMoneyRange(figures.wishRange) }), tone: 'neutral' },
    { key: 'giving', label: translate('summary.homeGiving'), value: translate('summary.homeGivingValue', { count: figures.givingCount }), hint: translate('summary.homeGivingHint', { count: figures.givingPeople }), tone: 'neutral' },
    {
      key: 'to-buy', label: translate('summary.homeToBuy'), value: translate('summary.homeToBuyValue', { count: figures.toBuy }),
      hint: figures.toBuy || !figures.givingCount ? translate('summary.homeToBuyHint') : translate('summary.homeToBuyDone'), tone: figures.toBuy || !figures.givingCount ? 'neutral' : 'good',
    },
    {
      key: 'remaining', label: translate('summary.homeRemaining'), value: remaining === null ? translate('common.dash') : formatMoney(remaining),
      hint: props.budget?.budget !== null && props.budget?.budget !== undefined ? translate('summary.homeRemainingHint', { total: formatMoney(props.budget.budget) }) : translate('summary.homeRemainingNone'),
      tone: pickRemainingTone(remaining),
    },
  ]
})
</script>

<template>
  <section
    class="card grid gap-3 sm:gap-4"
    :aria-label="translate('summary.homeTitle')"
  >
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 class="section-title flex min-w-0 items-center gap-2">
        <LottiePlayer
          name="summary"
          segment="intro"
          :loop="false"
          class="size-9 shrink-0 sm:size-11"
        />
        <span class="min-w-0">{{ translate('summary.homeTitle') }}</span>
      </h2>
      <NuxtLink
        :to="summaryPath"
        class="btn btn-primary btn-sm"
      >
        <LottieIcon name="table" />{{ translate('summary.homeOpen') }}
      </NuxtLink>
    </div>
    <ul class="ln-stagger grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
      <li
        v-for="tile in tiles"
        :key="tile.key"
        class="glass-soft grid min-w-0 content-start gap-0.5 p-2.5 sm:p-4"
      >
        <p class="text-sm font-semibold text-muted">
          {{ tile.label }}
        </p>
        <p
          class="break-words text-[clamp(1.05rem,0.9rem+1.2vw,1.7rem)] font-extrabold leading-tight tabular-nums"
          :class="TONE_CLASSES[tile.tone]"
        >
          {{ tile.value }}
        </p>
        <p class="text-xs text-muted">
          {{ tile.hint }}
        </p>
      </li>
    </ul>
  </section>
</template>
