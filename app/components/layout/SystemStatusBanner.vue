<script setup lang="ts">
import { TUNING } from '#shared/config/tuning'
import { useI18n } from '~/composables/i18n'
import { useLiveSettingsRefresh } from '~/composables/live-settings'
import { useSiteSettings } from '~/composables/site-settings'
import { APP_EVENTS } from '~/utils/app-events'

/**
 * "The system is unstable, please come back later": shown while the database or the photo store does not answer.
 * The state comes with the server-rendered settings and is refreshed every minute, when the page becomes visible
 * again and at once whenever a request finds the system unstable (with the other settings an admin may change).
 */
const REFRESH_INTERVAL_MS = TUNING.appComponentsLayoutSystemStatusBanner.REFRESH_INTERVAL_MS
const settings = useSiteSettings()
const refreshLiveSettings = useLiveSettingsRefresh()
const { translate } = useI18n()
const dismissedState = ref<string | null>(null)
let refreshTimer: ReturnType<typeof setInterval> | undefined

const health = computed(() => settings.value.system)
const stateKey = computed(() => `${health.value.state}:${health.value.reason}`)
const isVisible = computed(() => health.value.state !== 'ok' && dismissedState.value !== stateKey.value)
const isDown = computed(() => health.value.state === 'down')

function refreshHealth(): Promise<void> {
  return refreshLiveSettings()
}

function refreshWhenVisible(): void {
  if (document.visibilityState === 'visible') void refreshHealth()
}

function refreshAfterFailure(): void {
  void refreshHealth()
}

onMounted(() => {
  refreshTimer = setInterval(refreshWhenVisible, REFRESH_INTERVAL_MS)
  window.addEventListener(APP_EVENTS.unstableSystem, refreshAfterFailure)
  document.addEventListener('visibilitychange', refreshWhenVisible)
})
onBeforeUnmount(() => {
  clearInterval(refreshTimer)
  window.removeEventListener(APP_EVENTS.unstableSystem, refreshAfterFailure)
  document.removeEventListener('visibilitychange', refreshWhenVisible)
})
</script>

<template>
  <div
    v-if="isVisible"
    class="container-app relative z-[60] pt-safe"
  >
    <div
      role="status"
      aria-live="polite"
      class="glass-strong ln-pop-in mt-1.5 flex items-start gap-2.5 border-warn/50 px-3 py-2 sm:mt-2 sm:gap-3 sm:px-4 sm:py-3"
      :class="isDown ? 'border-bad/50' : ''"
    >
      <span
        class="mt-0.5 text-lg leading-none sm:text-2xl"
        aria-hidden="true"
      >{{ isDown ? '⛔' : '⚠️' }}</span>
      <div class="min-w-0 flex-1">
        <p class="text-sm font-bold sm:text-base">
          {{ translate(isDown ? 'status.down' : 'status.degraded') }}
        </p>
        <p class="text-xs text-muted sm:text-sm">
          {{ translate(health.reason === 'storage' ? 'status.storage' : 'status.database') }} {{ translate('status.comeBack') }}
        </p>
      </div>
      <button
        type="button"
        class="btn btn-ghost btn-sm size-8 min-h-8 shrink-0 p-0"
        :aria-label="translate('common.close')"
        @click="dismissedState = stateKey"
      >
        <LottieIcon name="close" />
      </button>
    </div>
  </div>
</template>
