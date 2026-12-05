<script setup lang="ts">
import { useConnectionCause, useConnectionRecovery, useConnectionState } from '~/composables/connectivity'
import { useI18n } from '~/composables/i18n'
import { useSiteSettings } from '~/composables/site-settings'
import { findDeviceStorage, isNoticeDue, markNoticeShown, readOutageMarks, saveOutageMarks, type OutageKind } from '~/utils/outage-notice'
import { formatCountdown } from '#shared/domain/maintenance-timer'

/**
 * Offline or in maintenance the site stays fully usable, read-only (pages and data from this device's copies):
 *   - a thin bar at the top (red offline, blue maintenance) that never covers anything (the page moves down by its
 *     height); a tap opens the message again;
 *   - the message itself, ONCE per outage (utils/outage-notice.ts), as a small card at the bottom that never blocks
 *     the page (only the card takes taps); it folds by itself after the admin's minutes, or with ✕.
 * When it is over the bar turns green for a moment. Nothing on the server or during hydration (the state starts
 * "online"), so it never changes the server's markup.
 */
const state = useConnectionState()
const cause = useConnectionCause()
const recovery = useConnectionRecovery()
const settings = useSiteSettings()
const { translate, formatShortDateTime } = useI18n()
const isCardOpen = ref(false)
const cardId = useId()
let foldTimer: ReturnType<typeof setTimeout> | undefined

const kind = computed<OutageKind | null>(() => (state.value === 'online' ? null : state.value))
// The time left in the blue bar, counted down every second while there is an end (16.7.0)
const now = ref(Date.now())
let tickTimer: ReturnType<typeof setInterval> | undefined
const endsAt = computed(() => (kind.value === 'maintenance' && settings.value.maintenanceUntil ? new Date(settings.value.maintenanceUntil).getTime() : null))
const remaining = computed(() => (endsAt.value === null || Number.isNaN(endsAt.value) ? null : formatCountdown(endsAt.value - now.value)))
watch(endsAt, (end) => {
  clearInterval(tickTimer)
  now.value = Date.now()
  if (end !== null) tickTimer = setInterval(() => (now.value = Date.now()), 1000)
})
function describeMaintenanceBar(): string {
  const reason = settings.value.maintenanceReason
  if (reason === 'backup' || reason === 'restore') {
    return translate(reason === 'backup' ? 'connectivity.maintenanceBarBackup' : 'connectivity.maintenanceBarRestore', { time: remaining.value ?? '…' })
  }
  return remaining.value ? translate('connectivity.maintenanceBarUntil', { time: remaining.value }) : translate('connectivity.maintenanceBar')
}
const isBarShown = computed(() => kind.value !== null || recovery.value !== null)
const tone = computed(() => (kind.value === null ? 'is-back' : kind.value === 'maintenance' ? 'is-maintenance' : 'is-offline'))
const barText = computed(() => {
  if (kind.value === null) return recovery.value === 'maintenance' ? translate('connectivity.maintenanceOver') : translate('connectivity.back')
  if (kind.value === 'maintenance') return describeMaintenanceBar()
  return cause.value === 'server' ? translate('connectivity.offlineBarServer') : translate('connectivity.offlineBarNetwork')
})

function closeCard(): void {
  clearTimeout(foldTimer)
  isCardOpen.value = false
}

function openCard(): void {
  clearTimeout(foldTimer)
  isCardOpen.value = true
  foldTimer = setTimeout(closeCard, settings.value.connectivity.offlineMessageMinutes * 60_000)
}

/** A new outage opens the message unless this device already showed it for this one. */
function applyState(next: OutageKind | null): void {
  if (next === null) return closeCard()
  const storage = findDeviceStorage()
  const marks = readOutageMarks(storage)
  const message = settings.value.maintenanceMessage ?? ''
  if (!isNoticeDue(marks, next, message, Date.now())) return closeCard()
  saveOutageMarks(storage, markNoticeShown(marks, next, message, Date.now()))
  openCard()
}

function toggleCard(): void {
  if (!kind.value) return
  if (isCardOpen.value) closeCard()
  else openCard()
}

watch(kind, applyState)
onMounted(() => applyState(kind.value))
onBeforeUnmount(() => {
  clearTimeout(foldTimer)
  clearInterval(tickTimer)
})
</script>

<template>
  <Transition name="ln-bar">
    <button
      v-if="isBarShown"
      type="button"
      class="ln-connection-bar"
      :class="tone"
      :aria-expanded="kind ? isCardOpen : undefined"
      :aria-controls="kind ? cardId : undefined"
      :aria-label="kind ? `${barText} · ${isCardOpen ? translate('connectivity.collapse') : translate('connectivity.expand')}` : barText"
      @click="toggleCard"
    >
      <span class="truncate">{{ barText }}</span>
    </button>
  </Transition>
  <Transition name="ln-card">
    <div
      v-if="kind && isCardOpen"
      class="ln-connection-dock"
    >
      <div
        :id="cardId"
        class="ln-connection-card"
        :class="tone"
        role="status"
        aria-live="polite"
      >
        <div class="min-w-0">
          <template v-if="kind === 'maintenance'">
            <strong class="block">🛠️ {{ settings.maintenanceReason === 'backup' ? translate('connectivity.maintenanceTitleBackup') : settings.maintenanceReason === 'restore' ? translate('connectivity.maintenanceTitleRestore') : translate('connectivity.maintenanceTitle') }}</strong>
            <span class="block">{{ settings.maintenanceReason ? translate('connectivity.maintenanceLeadBackup') : settings.maintenanceMessage || translate('connectivity.maintenanceLead') }}</span>
            <span
              v-if="settings.maintenanceUntil"
              class="block font-bold"
            >{{ translate('maintenance.backAt', { date: formatShortDateTime(settings.maintenanceUntil) }) }}</span>
          </template>
          <template v-else>
            <strong class="block">{{ cause === 'server' ? translate('connectivity.offlineTitleServer') : translate('connectivity.offlineTitleNetwork') }}</strong>
            <span class="block font-semibold">{{ translate('connectivity.offlineLead') }}</span>
            <span class="block opacity-80">{{ translate('connectivity.offlineRetrying') }}</span>
          </template>
        </div>
        <button
          type="button"
          class="ln-connection-close"
          :aria-label="translate('connectivity.collapse')"
          @click="closeCard"
        >
          ✕
        </button>
      </div>
    </div>
  </Transition>
</template>
