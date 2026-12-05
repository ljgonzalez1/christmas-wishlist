<script setup lang="ts">
import { type ChartStage, STAGE_COLORS, sumValues, type ValueFormatter } from '~/utils/charts/chart-model'

/**
 * Progress of the Christmas spend by stage: one 100 % bar with an ordered single-hue ramp (lighter = earlier),
 * 2 px gaps and a legend with values.
 */
const props = defineProps<{ title: string, stages: ChartStage[], format: ValueFormatter }>()
const total = computed(() => sumValues(props.stages.map(stage => stage.value)))
const summary = computed(() => props.stages.map(stage => `${stage.label} ${props.format(stage.value)}`).join(', '))

function computeSharePercent(value: number): number {
  return Math.round((value / total.value) * 100)
}
</script>

<template>
  <figure class="viz grid gap-3">
    <figcaption class="font-bold">
      {{ title }}
    </figcaption>
    <div
      class="flex h-5 w-full gap-[2px] overflow-hidden rounded-[4px] bg-line-soft"
      role="img"
      :aria-label="summary"
    >
      <span
        v-for="(stage, stageIndex) in stages"
        v-show="stage.value > 0"
        :key="stage.key"
        class="h-full transition-[flex-grow] duration-300"
        :style="{ flexGrow: stage.value, flexBasis: 0, background: STAGE_COLORS[stageIndex] }"
        :title="`${stage.label}: ${format(stage.value)}`"
      />
    </div>
    <ul class="grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-4">
      <li
        v-for="(stage, stageIndex) in stages"
        :key="stage.key"
        class="flex items-center gap-2"
      >
        <span
          class="size-3 shrink-0 rounded-sm"
          :style="{ background: STAGE_COLORS[stageIndex] }"
        />
        <span class="min-w-0">
          <span class="block truncate text-muted">{{ stage.label }}</span>
          <span class="font-semibold tabular-nums">{{ format(stage.value) }}<span
            v-if="total"
            class="text-muted"
          > · {{ computeSharePercent(stage.value) }} %</span></span>
        </span>
      </li>
    </ul>
  </figure>
</template>
