<script setup lang="ts">
import { useI18n } from '~/composables/i18n'
import { type ChartSeriesRow, selectSeriesColor, type ValueFormatter } from '~/utils/charts/chart-model'
import {
  BASELINE_Y, buildColumnPath, CHART_HEIGHT, CHART_PADDING, CHART_WIDTH, computeBarLeft, computeColumnLayout, computeValueY, PLOT_HEIGHT,
} from '~/utils/charts/column-layout'

/**
 * Grouped columns over time (income vs expenses per day): one y-axis, a recessive grid, rounded tops anchored to
 * the baseline, 2 px between neighbouring bars, a hover/focus tooltip per group and a table view. With many groups
 * only some labels are written (every one still has its tooltip and its row in the table).
 */
const props = defineProps<{ title: string, groups: ChartSeriesRow[], series: string[], format: ValueFormatter, rowHeader?: string }>()
const MAX_LABELS = 10
const labelEvery = computed(() => Math.max(1, Math.ceil(props.groups.length / MAX_LABELS)))
const { translate } = useI18n()
const GRID_FRACTIONS = [0.5, 1]
const layout = computed(() => computeColumnLayout(props.groups.length, props.series.length, Math.max(0, ...props.groups.flatMap(group => group.values))))
const gridLines = computed(() => GRID_FRACTIONS.map(fraction => ({ y: CHART_PADDING.top + PLOT_HEIGHT * (1 - fraction), value: layout.value.maxValue * fraction })))
const activeIndex = ref<number | null>(null)
const activeGroup = computed(() => (activeIndex.value === null ? null : props.groups[activeIndex.value] ?? null))

function computeGroupLeft(groupIndex: number): number {
  return CHART_PADDING.left + groupIndex * layout.value.step
}

function describeGroup(group: ChartSeriesRow): string {
  return `${group.label}: ${props.series.map((seriesName, seriesIndex) => `${seriesName} ${props.format(group.values[seriesIndex] ?? 0)}`).join(', ')}`
}

function buildBarPath(groupIndex: number, seriesIndex: number, value: number): string {
  return buildColumnPath(computeBarLeft(groupIndex, seriesIndex, props.series.length, layout.value), computeValueY(value, layout.value), layout.value.barWidth)
}

function computeTooltipLeftPercent(groupIndex: number): number {
  return ((computeGroupLeft(groupIndex) + layout.value.step / 2) / CHART_WIDTH) * 100
}
</script>

<template>
  <figure class="viz relative grid gap-3">
    <figcaption class="flex flex-wrap items-center justify-between gap-2">
      <span class="font-bold">{{ title }}</span>
      <ChartLegend :series="series" />
    </figcaption>
    <div class="relative">
      <svg
        :viewBox="`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`"
        class="h-auto w-full overflow-visible"
        role="img"
        :aria-label="title"
      >
        <template
          v-for="gridLine in gridLines"
          :key="gridLine.value"
        >
          <line
            :x1="CHART_PADDING.left"
            :x2="CHART_WIDTH - CHART_PADDING.right"
            :y1="gridLine.y"
            :y2="gridLine.y"
            class="viz-grid"
          />
          <text
            :x="CHART_PADDING.left"
            :y="gridLine.y - 4"
            class="viz-axis"
          >{{ format(Math.round(gridLine.value)) }}</text>
        </template>
        <line
          :x1="CHART_PADDING.left"
          :x2="CHART_WIDTH - CHART_PADDING.right"
          :y1="BASELINE_Y"
          :y2="BASELINE_Y"
          class="viz-base"
        />
        <g
          v-for="(group, groupIndex) in groups"
          :key="group.key"
          tabindex="0"
          class="outline-none"
          :aria-label="describeGroup(group)"
          @mouseenter="activeIndex = groupIndex"
          @mouseleave="activeIndex = null"
          @focus="activeIndex = groupIndex"
          @blur="activeIndex = null"
        >
          <rect
            :x="computeGroupLeft(groupIndex)"
            :y="CHART_PADDING.top"
            :width="layout.step"
            :height="PLOT_HEIGHT"
            :class="activeIndex === groupIndex ? 'viz-hover' : ''"
            fill="transparent"
          />
          <path
            v-for="(value, seriesIndex) in group.values"
            :key="seriesIndex"
            :d="buildBarPath(groupIndex, seriesIndex, value)"
            :fill="selectSeriesColor(seriesIndex)"
          />
          <text
            v-if="groupIndex % labelEvery === 0 || groupIndex === groups.length - 1"
            :x="computeGroupLeft(groupIndex) + layout.step / 2"
            :y="CHART_HEIGHT - 8"
            text-anchor="middle"
            class="viz-axis"
          >{{ group.label }}</text>
        </g>
      </svg>
      <div
        v-if="activeGroup && activeIndex !== null"
        class="viz-tip"
        role="tooltip"
        :style="{ left: `${computeTooltipLeftPercent(activeIndex)}%`, top: '0px' }"
      >
        <span class="font-bold">{{ activeGroup.label }}</span>
        <span
          v-for="(seriesName, seriesIndex) in series"
          :key="seriesName"
          class="flex items-center gap-1.5"
        ><span
          class="size-2.5 rounded-sm"
          :style="{ background: selectSeriesColor(seriesIndex) }"
        />{{ seriesName }} <strong class="tabular-nums">{{ format(activeGroup.values[seriesIndex] ?? 0) }}</strong></span>
      </div>
    </div>
    <ChartDataTable
      :row-header="rowHeader ?? translate('charts.month')"
      :rows="groups"
      :series="series"
      :format="format"
      :shows-total="false"
    />
  </figure>
</template>
