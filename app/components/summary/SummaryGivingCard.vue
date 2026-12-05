<script setup lang="ts">
import { PAGE_PATHS } from '#shared/constants/routes'
import { useI18n } from '~/composables/i18n'
import { useSummaryActions } from '~/composables/summary-actions'
import type { GivingRow, SummaryColumn } from '~/utils/gift-summary'

/**
 * "To give" (16.11.0; "Requested gifts I plan to give" in 16.10.0): what the member is going to give, the most wanted
 * first — photo, what it is, for whom, how far it got, how many and their part — and Explore to add more.
 */
const props = defineProps<{ rows: GivingRow[] }>()
const { translate, formatMoney } = useI18n()
const { openGivingRow, releaseGivingRow } = useSummaryActions()
const columns = computed<SummaryColumn[]>(() => [
  { key: 'photo', label: translate('summary.colPhoto') },
  { key: 'name', label: translate('summary.colName') },
  { key: 'owner', label: translate('summary.colFor') },
  { key: 'status', label: translate('summary.colStatus') },
  { key: 'quantity', label: translate('summary.colQuantity'), isEnd: true },
  { key: 'estimate', label: translate('summary.colShare'), isEnd: true },
  { key: 'actions', label: translate('summary.colActions') },
])
const total = computed(() => translate('summary.givingTotal', { total: formatMoney(props.rows.reduce((sum, row) => sum + row.share, 0)) }))
</script>

<template>
  <section
    class="card grid gap-3 sm:gap-4"
    :aria-label="translate('summary.givingTitle')"
  >
    <div class="flex flex-wrap items-start justify-between gap-2">
      <h2 class="section-title min-w-0">
        {{ translate('summary.givingTitle') }}
      </h2>
      <NuxtLink
        :to="PAGE_PATHS.explore"
        class="btn btn-primary btn-sm"
      >
        {{ translate('summary.givingPick') }}
      </NuxtLink>
    </div>
    <template v-if="rows.length">
      <SummaryTable
        :caption="translate('summary.givingTitle')"
        :columns="columns"
      >
        <SummaryGivingRow
          v-for="row in rows"
          :key="row.key"
          :row="row"
          @open="openGivingRow(row)"
          @release="releaseGivingRow(row)"
        />
      </SummaryTable>
      <p class="text-right text-sm text-muted">
        {{ total }}
      </p>
    </template>
    <EmptyState
      v-else
      animation="heart"
      :text="translate('summary.givingEmpty')"
    />
  </section>
</template>
