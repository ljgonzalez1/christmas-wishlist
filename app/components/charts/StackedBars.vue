<script setup lang="ts">
import { useI18n } from '~/composables/i18n'
import { type ChartSeriesRow, selectSeriesColor, sumValues, type ValueFormatter } from '~/utils/charts/chart-model'

/**
 * Horizontal stacked bars (one row per person or category). Legend for two or more series, the total at the end
 * of each bar, a hover/focus tooltip per segment and a table view.
 */
const props = defineProps<{ title: string, rows: ChartSeriesRow[], series: string[], format: ValueFormatter }>()
const { translate } = useI18n()

interface SegmentTooltip {
  left: number
  top: number
  label: string
  value: string
  color: string
}

const figure = ref<HTMLElement | null>(null)
const tooltip = ref<SegmentTooltip | null>(null)
const largestTotal = computed(() => Math.max(1, ...props.rows.map(row => sumValues(row.values))))

function computeBarWidthPercent(row: ChartSeriesRow): number {
  return (sumValues(row.values) / largestTotal.value) * 100
}

function showTooltip(event: MouseEvent | FocusEvent, row: ChartSeriesRow, seriesIndex: number, value: number): void {
  const figureBox = figure.value?.getBoundingClientRect()
  if (!figureBox) return
  const segmentBox = (event.currentTarget as HTMLElement).getBoundingClientRect()
  tooltip.value = {
    left: segmentBox.left - figureBox.left + segmentBox.width / 2,
    top: segmentBox.top - figureBox.top,
    label: `${row.label} · ${props.series[seriesIndex]}`,
    value: props.format(value),
    color: selectSeriesColor(seriesIndex),
  }
}

function hideTooltip(): void {
  tooltip.value = null
}
</script>

<template>
  <figure
    ref="figure"
    class="viz relative grid gap-3"
  >
    <figcaption class="flex flex-wrap items-center justify-between gap-2">
      <span class="font-bold">{{ title }}</span>
      <ChartLegend
        v-if="series.length > 1"
        :series="series"
      />
    </figcaption>
    <ul class="grid gap-2.5">
      <li
        v-for="row in rows"
        :key="row.key"
        class="grid grid-cols-[minmax(5rem,9rem)_minmax(0,1fr)] items-center gap-3 text-sm max-sm:grid-cols-1 max-sm:gap-1"
      >
        <span class="truncate font-semibold">{{ row.label }}</span>
        <span class="flex min-w-0 items-center gap-2">
          <span
            class="flex h-3.5 min-w-0 gap-[2px]"
            :style="{ width: `${computeBarWidthPercent(row)}%` }"
          >
            <span
              v-for="(value, seriesIndex) in row.values"
              v-show="value > 0"
              :key="seriesIndex"
              tabindex="0"
              class="h-full first:rounded-l-[4px] last:rounded-r-[4px] outline-offset-2 transition-opacity hover:opacity-80 focus-visible:outline-2"
              :style="{ flexGrow: value, flexBasis: 0, background: selectSeriesColor(seriesIndex) }"
              :aria-label="`${row.label}, ${series[seriesIndex]}: ${format(value)}`"
              @mouseenter="showTooltip($event, row, seriesIndex, value)"
              @focus="showTooltip($event, row, seriesIndex, value)"
              @mouseleave="hideTooltip"
              @blur="hideTooltip"
            />
          </span>
          <span class="shrink-0 tabular-nums text-muted">{{ format(sumValues(row.values)) }}</span>
        </span>
      </li>
    </ul>
    <div
      v-if="tooltip"
      class="viz-tip"
      :style="{ left: `${tooltip.left}px`, top: `${tooltip.top}px` }"
      role="tooltip"
    >
      <span class="flex items-center gap-1.5"><span
        class="size-2.5 rounded-sm"
        :style="{ background: tooltip.color }"
      />{{ tooltip.label }}</span>
      <strong class="tabular-nums">{{ tooltip.value }}</strong>
    </div>
    <ChartDataTable
      :row-header="translate('charts.name')"
      :rows="rows"
      :series="series"
      :format="format"
      shows-total
    />
  </figure>
</template>
