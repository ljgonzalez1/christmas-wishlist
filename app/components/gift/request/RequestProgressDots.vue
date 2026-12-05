<script setup lang="ts">
import { useI18n } from '~/composables/i18n'

/**
 * 16.14.0: one dot per screen of the request, always joined by the line: the ones walked (filled, with a check), the
 * current one (ringed) and the ones foreseen. The route changes as shops, options or items are added; the dots
 * shrink when there are many so they always fit on one line (labels for screen readers). Past 24 each dot takes an
 * equal slot that shrinks with the width, so even a very long pack never overflows; the line then runs between the
 * first and the last slot's centre.
 */
const props = defineProps<{ labels: string[], currentIndex: number }>()
const { translate } = useI18n()
const total = computed(() => props.labels.length)
const fillPercent = computed(() => (total.value > 1 ? (props.currentIndex / (total.value - 1)) * 100 : 0))
/** Up to 12 dots with their check, up to 24 smaller, more without it */
const density = computed(() => (total.value <= 12 ? 'roomy' : total.value <= 24 ? 'compact' : 'dense'))
const isSlotted = computed(() => density.value === 'dense')
/** In slots the line starts and ends at the centre of the first and last slot */
const lineInset = computed(() => (isSlotted.value ? { left: `calc(50% / ${total.value})`, right: `calc(50% / ${total.value})` } : {}))
const DOT_SIZES = {
  roomy: { done: 'size-4', current: 'size-5', ahead: 'size-3.5' },
  compact: { done: 'size-3', current: 'size-4', ahead: 'size-2.5' },
  dense: { done: 'aspect-square w-full max-w-2', current: 'aspect-square w-full max-w-3', ahead: 'aspect-square w-full max-w-2' },
} as const

function describeDot(index: number): string {
  const label = props.labels[index] ?? ''
  if (index < props.currentIndex) return `${label} (${translate('auth.stepDone')})`
  return index === props.currentIndex ? `${label} (${translate('auth.stepCurrent')})` : label
}

function readDotClass(index: number): string {
  const sizes = DOT_SIZES[density.value]
  if (index < props.currentIndex) return `${sizes.done} border-primary bg-primary text-white`
  if (index === props.currentIndex) return `${sizes.current} border-primary bg-surface ring-4 ring-primary/25`
  return `${sizes.ahead} border-line bg-surface`
}
</script>

<template>
  <nav
    class="relative py-1.5"
    :aria-label="translate('auth.progress')"
  >
    <div
      class="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-surface-soft"
      :class="isSlotted ? '' : 'inset-x-1.5'"
      :style="lineInset"
      aria-hidden="true"
    >
      <div
        class="h-full rounded-full bg-primary transition-[width] duration-300 motion-reduce:transition-none"
        :style="{ width: `${fillPercent}%` }"
      />
    </div>
    <ol class="relative flex items-center justify-between">
      <li
        v-for="(label, index) in labels"
        :key="`${index}-${label}`"
        class="grid place-items-center"
        :class="isSlotted ? 'min-w-0 flex-1 px-px' : ''"
        :aria-current="index === currentIndex ? 'step' : undefined"
      >
        <span
          class="grid place-items-center rounded-full transition-all duration-300 motion-reduce:transition-none"
          :class="[readDotClass(index), isSlotted ? 'border' : 'border-2']"
          aria-hidden="true"
        >
          <svg
            v-if="index < currentIndex && density === 'roomy'"
            viewBox="0 0 12 12"
            class="size-2.5"
          ><path
            d="M2.5 6.2 5 8.6 9.6 3.6"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          /></svg>
        </span>
        <span class="sr-only">{{ describeDot(index) }}</span>
      </li>
    </ol>
  </nav>
</template>
