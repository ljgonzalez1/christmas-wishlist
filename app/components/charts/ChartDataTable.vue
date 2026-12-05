<script setup lang="ts">
import { type ChartSeriesRow, sumValues, type ValueFormatter } from '~/utils/charts/chart-model'
import { useI18n } from '~/composables/i18n'

/** The table view of a chart (collapsed by default). */
defineProps<{ rowHeader: string, rows: ChartSeriesRow[], series: string[], format: ValueFormatter, showsTotal: boolean }>()
const { translate } = useI18n()
</script>

<template>
  <details class="text-sm">
    <summary class="cursor-pointer font-semibold text-muted">
      {{ translate('charts.table') }}
    </summary>
    <div class="mt-2 overflow-x-auto">
      <table class="w-full text-left tabular-nums">
        <thead>
          <tr class="text-muted">
            <th class="py-1 pr-3">
              {{ rowHeader }}
            </th>
            <th
              v-for="seriesName in series"
              :key="seriesName"
              class="py-1 pr-3 text-right"
            >
              {{ seriesName }}
            </th>
            <th
              v-if="showsTotal"
              class="py-1 text-right"
            >
              {{ translate('common.total') }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="row in rows"
            :key="row.key"
            class="border-t border-line-soft"
          >
            <td class="py-1 pr-3">
              {{ row.label }}
            </td>
            <td
              v-for="(value, valueIndex) in row.values"
              :key="valueIndex"
              class="py-1 pr-3 text-right"
            >
              {{ format(value) }}
            </td>
            <td
              v-if="showsTotal"
              class="py-1 text-right font-semibold"
            >
              {{ format(sumValues(row.values)) }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </details>
</template>
