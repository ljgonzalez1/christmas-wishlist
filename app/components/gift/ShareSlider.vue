<script setup lang="ts">
import { TUNING } from '#shared/config/tuning'
import type { SplitShareSummary } from '#shared/contracts/split'
import { allocateShares, FULL_SHARE_BP, type ShareAmount } from '#shared/domain/split-shares'
import { useI18n } from '~/composables/i18n'

/**
 * Percentage slider for a shared gift: a stacked bar with every accepted participant, "you" (the value being
 * chosen) and whoever reserved the gift (who covers the rest), each with the exact amount (largest remainder: the
 * parts always add up to the price). Never above `max` (the server and the database check again).
 */
const share = defineModel<number>({ required: true })
const props = defineProps<{ price: number, max: number, others: SplitShareSummary[], ownLabel: string, restLabel: string, disabled?: boolean }>()
const { translate, formatMoney, formatShare } = useI18n()
const sliderId = useId()
const STEP_BASIS_POINTS = TUNING.appComponentsGiftShareSlider.STEP_BASIS_POINTS
const OWN_COLOR = '#e2405a'
const REST_COLOR = '#1f8a5b'
const OTHER_COLORS = ['#e8b02a', '#4fd197', '#7aa7ff', '#c084fc', '#f472b6', '#38bdf8']

interface SharePart {
  key: string
  label: string
  basisPoints: number
  amount: number
  color: string
  isOwn: boolean
}

const clampedShare = computed({
  get: () => Math.min(share.value, props.max),
  set: (value: number) => {
    share.value = Math.max(0, Math.min(props.max, Math.round(value)))
  },
})

function allocateSafely(requests: { key: string, basisPoints: number }[]): ShareAmount[] {
  try {
    return allocateShares(props.price, requests, 'rest')
  }
  catch {
    return []
  }
}

const parts = computed<SharePart[]>(() => {
  const otherRequests = props.others.map((other, index) => ({ key: `other${index}`, basisPoints: other.shareBasisPoints }))
  const amounts = allocateSafely([...otherRequests, { key: 'own', basisPoints: clampedShare.value }])
  const findAmount = (key: string) => amounts.find(amount => amount.key === key)?.amount ?? 0
  const othersTotal = props.others.reduce((total, other) => total + other.shareBasisPoints, 0)
  return [
    { key: 'own', label: props.ownLabel, basisPoints: clampedShare.value, amount: findAmount('own'), color: OWN_COLOR, isOwn: true },
    ...props.others.map((other, index) => ({
      key: `other${index}`, label: other.name, basisPoints: other.shareBasisPoints, amount: findAmount(`other${index}`), color: OTHER_COLORS[index % OTHER_COLORS.length]!, isOwn: false,
    })),
    { key: 'rest', label: props.restLabel, basisPoints: Math.max(0, FULL_SHARE_BP - clampedShare.value - othersTotal), amount: findAmount('rest'), color: REST_COLOR, isOwn: false },
  ]
})
const ownAmount = computed(() => parts.value[0]?.amount ?? 0)

function nudgeShare(delta: number): void {
  clampedShare.value = clampedShare.value + delta
}
</script>

<template>
  <div class="grid gap-3">
    <div class="flex items-end justify-between gap-2">
      <label
        :for="sliderId"
        class="label mb-0"

        data-no-mark
      >{{ translate('split.yourShare') }}</label>
      <p
        class="text-right"
        aria-live="polite"
      >
        <span class="text-2xl font-extrabold tabular-nums text-primary">{{ formatShare(clampedShare) }}</span>
        <span class="ml-1 font-semibold tabular-nums">{{ formatMoney(ownAmount) }}</span>
      </p>
    </div>
    <div class="flex items-center gap-2">
      <button
        type="button"
        class="btn btn-ghost btn-icon size-10 min-h-10"
        :aria-label="translate('split.less')"
        :disabled="disabled || clampedShare <= 0"
        @click="nudgeShare(-STEP_BASIS_POINTS)"
      >
        −
      </button>
      <input
        :id="sliderId"
        v-model.number="clampedShare"
        type="range"
        min="0"
        :max="max"
        :step="STEP_BASIS_POINTS / 2"
        class="ln-range flex-1"
        :style="{ '--fill': `${max ? (clampedShare / max) * 100 : 0}%` }"
        :disabled="disabled || max <= 0"
        :aria-valuetext="`${formatShare(clampedShare)} · ${formatMoney(ownAmount)}`"
      >
      <button
        type="button"
        class="btn btn-ghost btn-icon size-10 min-h-10"
        :aria-label="translate('split.more')"
        :disabled="disabled || clampedShare >= max"
        @click="nudgeShare(STEP_BASIS_POINTS)"
      >
        +
      </button>
    </div>
    <p class="text-sm text-muted">
      {{ translate('split.maxHint', { max: formatShare(max) }) }}
    </p>
    <div
      class="flex h-4 w-full overflow-hidden rounded-full bg-line-soft"
      aria-hidden="true"
    >
      <span
        v-for="part in parts"
        :key="part.key"
        class="h-full transition-[width] duration-200"
        :style="{ width: `${part.basisPoints / 100}%`, background: part.color }"
      />
    </div>
    <ul class="grid gap-1.5 text-sm">
      <li
        v-for="part in parts"
        :key="part.key"
        class="flex items-center gap-2"
        :class="part.isOwn ? 'font-bold' : ''"
      >
        <span
          class="size-3 shrink-0 rounded-full"
          :style="{ background: part.color }"
          aria-hidden="true"
        />
        <span class="min-w-0 flex-1 truncate">{{ part.label }}</span>
        <span class="tabular-nums text-muted">{{ formatShare(part.basisPoints) }}</span>
        <span class="w-28 text-right tabular-nums">{{ formatMoney(part.amount) }}</span>
      </li>
    </ul>
  </div>
</template>
