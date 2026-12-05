<script setup lang="ts">
import { useI18n } from '~/composables/i18n'

/** A bar with one dot per step of a guided flow: done, current and still ahead (labels for screen readers). */
const props = defineProps<{ labels: string[], currentIndex: number }>()
const { translate } = useI18n()
const fillPercent = computed(() => (props.labels.length > 1 ? (props.currentIndex / (props.labels.length - 1)) * 100 : 0))

function describeDot(index: number): string {
  const label = props.labels[index] ?? ''
  if (index < props.currentIndex) return `${label} (${translate('auth.stepDone')})`
  return index === props.currentIndex ? `${label} (${translate('auth.stepCurrent')})` : label
}
</script>

<template>
  <nav
    class="grid gap-2"
    :aria-label="translate('auth.progress')"
  >
    <p
      class="text-xs font-bold uppercase tracking-wide text-muted"
      aria-live="polite"
    >
      {{ translate('auth.stepOf', { current: currentIndex + 1, total: labels.length }) }}
    </p>
    <div class="relative py-1">
      <div
        class="absolute inset-x-1 top-1/2 h-1 -translate-y-1/2 rounded-full bg-surface-soft"
        aria-hidden="true"
      >
        <div
          class="h-full rounded-full bg-primary transition-[width] duration-300"
          :style="{ width: `${fillPercent}%` }"
        />
      </div>
      <ol class="relative flex items-center justify-between">
        <li
          v-for="(label, index) in labels"
          :key="label"
          class="grid place-items-center"
          :aria-current="index === currentIndex ? 'step' : undefined"
        >
          <span
            class="block rounded-full border-2 transition-all duration-300"
            :class="index < currentIndex
              ? 'size-3 border-primary bg-primary'
              : index === currentIndex ? 'size-4 border-primary bg-surface ring-4 ring-primary/25' : 'size-3 border-line bg-surface'"
            aria-hidden="true"
          />
          <span class="sr-only">{{ describeDot(index) }}</span>
        </li>
      </ol>
    </div>
  </nav>
</template>
