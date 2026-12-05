<script setup lang="ts">
import { selectSeriesColor } from '~/utils/charts/chart-model'

/** Legend of a multi-series chart (identity is never carried by colour alone). */
defineProps<{ series: string[] }>()
</script>

<template>
  <span class="flex flex-wrap gap-3 text-sm text-muted">
    <span
      v-for="(seriesName, seriesIndex) in series"
      :key="seriesName"
      class="inline-flex items-center gap-1.5"
    ><span
      class="size-3 rounded-sm"
      :style="{ background: selectSeriesColor(seriesIndex) }"
    />{{ seriesName }}</span>
  </span>
</template>
