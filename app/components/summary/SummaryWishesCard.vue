<script setup lang="ts">
import type { Gift } from '#shared/contracts/gift'
import { useGiftEditorDialog } from '~/composables/gift-dialogs'
import { useI18n } from '~/composables/i18n'
import { groupWishes, type SummaryColumn } from '~/utils/gift-summary'
import { estimateWishes } from '~/utils/wish-estimates'
import { useSiteSettings } from '~/composables/site-settings'

/**
 * "Things I would like" (16.10.0): the member's own open wishes as a table, with "no guarantee" in plain sight.
 * 16.11.0: the wishes of a group (options or a combined gift) together under its heading, the most wanted first.
 */
const props = defineProps<{ wishes: Gift[] }>()
const { translate, formatMoneyRange } = useI18n()
const { openGiftCreation } = useGiftEditorDialog()
const entries = computed(() => groupWishes(props.wishes))
const settings = useSiteSettings()
const columns = computed<SummaryColumn[]>(() => [
  { key: 'photo', label: translate('summary.colPhoto') },
  { key: 'name', label: translate('summary.colName') },
  { key: 'description', label: translate('summary.colDescription') },
  { key: 'place', label: translate('summary.colPlace') },
  { key: 'link', label: translate('summary.colLink') },
  { key: 'price', label: translate('summary.colPrice'), isEnd: true },
  { key: 'actions', label: translate('summary.colActions') },
])
// 16.11.1: a group counts once, and the estimate is a range (one of the options, a combined gift as chosen)
const total = computed(() => {
  const estimate = estimateWishes(props.wishes, settings.value.amountLimits.maximum)
  return translate('summary.wishesTotal', { count: estimate.count, total: formatMoneyRange(estimate) })
})
</script>

<template>
  <section
    class="card grid gap-3 sm:gap-4"
    :aria-label="translate('summary.wishesTitle')"
  >
    <div class="flex flex-wrap items-start justify-between gap-2">
      <div class="min-w-0">
        <h2 class="section-title">
          {{ translate('summary.wishesTitle') }}
        </h2>
        <p class="text-sm font-bold text-pine-700 dark:text-pine-400">
          {{ translate('summary.wishesNote') }}
        </p>
      </div>
      <button
        type="button"
        class="btn btn-primary btn-sm"
        @click="openGiftCreation()"
      >
        {{ translate('summary.wishesAdd') }}
      </button>
    </div>
    <template v-if="wishes.length">
      <SummaryTable
        :caption="translate('summary.wishesTitle')"
        :columns="columns"
        is-grouped
      >
        <SummaryWishGroup
          v-for="entry in entries"
          :key="entry.key"
          :entry="entry"
          :column-count="columns.length"
        />
      </SummaryTable>
      <p class="text-right text-sm text-muted">
        {{ total }}
      </p>
    </template>
    <EmptyState
      v-else
      :text="translate('summary.wishesEmpty')"
    />
  </section>
</template>
