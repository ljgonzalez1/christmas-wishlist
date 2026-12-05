<script setup lang="ts">
import type { SummaryColumn } from '~/utils/gift-summary'

/**
 * The tables of the summary page (16.10.0): a caption for screen readers, the header on wide screens and the rows
 * (SummaryWishRow, SummaryGivingRow, SummaryExtraRow). 16.11.0: `isGrouped` — the slot brings its own row groups
 * (<tbody>: one wish, or the wishes of one group with a heading). The layout lives in main.css (.ln-summary-table).
 */
defineProps<{ caption: string, columns: SummaryColumn[], isGrouped?: boolean }>()
</script>

<template>
  <div class="min-w-0 overflow-x-auto md:-mx-1">
    <table class="ln-summary-table">
      <caption class="sr-only">
        {{ caption }}
      </caption>
      <thead>
        <tr>
          <th
            v-for="column in columns"
            :key="column.key"
            scope="col"
            :class="{ 'ln-cell-end': column.isEnd }"
          >
            <span :class="{ 'sr-only': column.key === 'actions' }">{{ column.label }}</span>
          </th>
        </tr>
      </thead>
      <slot v-if="isGrouped" />
      <tbody v-else>
        <slot />
      </tbody>
    </table>
  </div>
</template>
