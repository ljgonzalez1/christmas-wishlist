<script setup lang="ts">
import { useI18n } from '~/composables/i18n'
import { useReservationList } from '~/composables/reservation-list'
import { countGiftEntries } from '~/utils/gift-entries'

/** What the member is going to give: reservations (and shared gifts), extra gifts and the budget. */
type ReservationsTab = 'reserved' | 'extras'
const { translate } = useI18n()
useHead(() => ({ title: translate('nav.reservations') }))
const route = useRoute()
const activeTab = ref<ReservationsTab>(route.query.tab === 'extras' ? 'extras' : 'reserved')
const { reservations, refreshReservations, computeViewerShare, countPeople, changeReservationStatus } = await useReservationList()
const reservedGifts = computed(() => reservations.value?.items ?? [])
const tabOptions = computed(() => [
  // 16.14.1: a combined gift (or several options of one group) counts once
  { value: 'reserved' as const, label: translate('reservations.tabRequested', { count: countGiftEntries(reservedGifts.value) }) },
  { value: 'extras' as const, label: translate('extras.title') },
])
</script>

<template>
  <div class="grid gap-3 sm:gap-6">
    <PageHeader
      :title="translate('reservations.title')"
      :lead="translate('reservations.lead')"
    />
    <BudgetCard
      :summary="reservations?.budget ?? null"
      @updated="refreshReservations"
    />
    <SegmentedTabs
      v-model="activeTab"
      :options="tabOptions"
    />
    <ReservedGiftsSection
      v-if="activeTab === 'reserved'"
      :gifts="reservedGifts"
      :compute-viewer-share="computeViewerShare"
      :count-people="countPeople"
      @change-status="changeReservationStatus"
    />
    <ExtraGiftsSection
      v-else
      @changed="refreshReservations"
    />
  </div>
</template>
