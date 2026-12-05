<script setup lang="ts">
import { refreshBudgetStatus } from '~/composables/budget-status'
import { useI18n } from '~/composables/i18n'
import { useSummaryData } from '~/composables/summary-data'

/**
 * The summary (16.10.0): everything of the member on one simple page with its own animation on top. 16.11.0: the
 * budget and spending, what they are going to give (the most wanted first, with photo, stage and units), the things
 * they would like (no guarantee; groups and combined gifts together, the most wanted first) and their extra gifts.
 * Rendered on the server from the same answers the other pages use; every action opens the site's usual dialogs.
 */
const { translate } = useI18n()
useHead(() => ({ title: translate('nav.summary') }))
const summary = useSummaryData('summary')
await summary.whenLoaded
const { wishes, givingRows, budget, extras, hasFailed, refreshGiving, refreshExtras, refreshEverything } = summary

async function reloadAfterExtras(): Promise<void> {
  await Promise.all([refreshExtras(), refreshGiving()])
  void refreshBudgetStatus()
}
</script>

<template>
  <div class="grid gap-3 sm:gap-6">
    <SummaryHero />
    <p
      v-if="hasFailed"
      role="status"
      class="glass-soft flex flex-wrap items-center justify-between gap-2 border-warn/50 bg-warn/10 p-3 text-sm font-semibold"
    >
      <span class="min-w-0">{{ translate('summary.loadFailed') }}</span>
      <button
        type="button"
        class="btn btn-ghost btn-sm"
        @click="refreshEverything()"
      >
        {{ translate('summary.retry') }}
      </button>
    </p>
    <div class="ln-stagger grid gap-3 sm:gap-6">
      <SummaryBudgetCard
        :summary="budget"
        @updated="refreshGiving()"
      />
      <SummaryGivingCard :rows="givingRows" />
      <SummaryWishesCard :wishes="wishes" />
      <SummaryExtrasCard
        :extras="extras"
        @changed="reloadAfterExtras"
      />
    </div>
  </div>
</template>
