import { askServiceWorker } from '~/utils/service-worker-messages'
import { useConnectionCause, useConnectionRecovery, useConnectionState, useConnectivityNotices, type ConnectivityNoticeKind } from '~/composables/connectivity'
import { useLiveSettingsRefresh } from '~/composables/live-settings'
import { useSessionState } from '~/composables/session-state'
import { useSiteSettings } from '~/composables/site-settings'
import { listApiBases } from '~/utils/api-bases'
import { APP_EVENTS } from '~/utils/app-events'
import { ConnectivityMonitor, type MonitoredState } from '~/utils/connectivity-monitor'
import { probeAnyApi } from '~/utils/connectivity-probe'

const PROBE_TIMEOUT_MS = 8000
/** While the page is visible and online, one light health check this often (it notices maintenance in time) */
const PERIODIC_CHECK_MS = 60_000
/** The green "back" message, before it folds away */
const RECOVERY_SHOW_MS = 2500
const NOTICE_MS: Record<ConnectivityNoticeKind, number> = { slow: 6000, unstableNetwork: 3000, unstableServer: 3000, backRefreshed: 4500, maintenanceOver: 4500 }
/** A flaky link must not keep repeating the same notice: once, then quiet this long */
const QUIET_AFTER_MS: Partial<Record<ConnectivityNoticeKind, number>> = { unstableNetwork: 10 * 60_000, unstableServer: 10 * 60_000 }
let lastNoticeId = 0

/**
 * Watches the connection (rules in utils/connectivity-monitor.ts): failed and slow requests, the browser's
 * online/offline events and the settings' maintenance flag. Offline and in maintenance the site stays usable,
 * read-only: the service worker answers pages and data from the copies saved on this device (no request reaches the
 * server or its database), links open those copies, details open from what the page already shows; the message
 * opens once per outage (components/layout/ConnectivityBanner.vue). When it is over, the bar turns green, every view
 * reloads its data and a notice from the top says so.
 */
export default defineNuxtPlugin((nuxtApp) => {
  const state = useConnectionState()
  const cause = useConnectionCause()
  const recovery = useConnectionRecovery()
  const notices = useConnectivityNotices()
  const settings = useSiteSettings()
  const session = useSessionState()
  const router = useRouter()
  const refreshLiveSettings = useLiveSettingsRefresh()
  let recoveryTimer: ReturnType<typeof setTimeout> | undefined

  const lastShownAt: Partial<Record<ConnectivityNoticeKind, number>> = {}

  function showNotice(kind: ConnectivityNoticeKind, durationMs = NOTICE_MS[kind]): void {
    if (Date.now() - (lastShownAt[kind] ?? Number.NEGATIVE_INFINITY) < (QUIET_AFTER_MS[kind] ?? 0)) return
    lastShownAt[kind] = Date.now()
    const notice = { id: ++lastNoticeId, kind }
    notices.value = [...notices.value.filter(entry => entry.kind !== kind), notice]
    setTimeout(() => (notices.value = notices.value.filter(entry => entry.id !== notice.id)), durationMs)
  }

  /** One field of the service worker's answer (the fallback when there is no worker or it does not reply). */
  async function askServiceWorkerMode(message: Record<string, unknown>, field: 'mode' | 'previous', fallback: MonitoredState): Promise<MonitoredState> {
    const answer = await askServiceWorker<Record<string, MonitoredState | undefined>>(message)
    return answer?.[field] ?? fallback
  }

  /** The service worker answers from this device while the page is read-only; it replies with its previous mode. */
  function tellServiceWorker(mode: MonitoredState): Promise<MonitoredState> {
    return askServiceWorkerMode({ type: 'mode', mode }, 'previous', mode)
  }

  /** Everything the page shows is asked for again (the server confirms it all), then the person is told. */
  async function refreshEverything(previous: 'offline' | 'maintenance'): Promise<void> {
    await refreshLiveSettings().catch(() => undefined)
    await refreshNuxtData().catch(() => undefined)
    navigator.serviceWorker?.controller?.postMessage({ type: 'check-assets' })
    window.dispatchEvent(new Event(APP_EVENTS.connectionBack))
    showNotice(previous === 'maintenance' ? 'maintenanceOver' : 'backRefreshed')
  }

  const monitor = new ConnectivityMonitor({
    probe: () => probeAnyApi(listApiBases(settings.value.network, { host: location.host, origin: location.origin }), PROBE_TIMEOUT_MS),
    readSettings: () => settings.value.connectivity,
    isMaintenanceExempt: () => session.value.user?.role === 'admin' || !!session.value.impersonator,
    now: () => Date.now(),
    schedule: (callback, delayMs) => setTimeout(callback, delayMs),
    cancel: timer => clearTimeout(timer as ReturnType<typeof setTimeout>),
    showNotice: notice => showNotice(notice, notice === 'slow' ? NOTICE_MS.slow : settings.value.connectivity.instabilitySeconds * 1000),
    changeState: (next, nextCause, previous) => {
      state.value = next
      cause.value = nextCause
      void tellServiceWorker(next)
      clearTimeout(recoveryTimer)
      if (next !== 'online' || previous === 'online') return
      recovery.value = previous
      if (previous === 'maintenance') settings.value = { ...settings.value, maintenance: false }
      recoveryTimer = setTimeout(() => (recovery.value = null), RECOVERY_SHOW_MS)
      void refreshEverything(previous)
    },
  })

  // Read-only: a link opens the saved copy of its page (a full load the service worker answers from this device)
  router.beforeEach((to, from) => {
    if (state.value === 'online' || !from.name || to.fullPath === from.fullPath) return
    window.location.assign(to.fullPath)
    return false
  })

  watch(() => settings.value.maintenance, (isClosed) => {
    if (isClosed) monitor.reportMaintenance()
    else if (state.value === 'maintenance') monitor.checkNow()
  })
  // The admin signed in during maintenance (16.4.1): its pages work normally from then on
  watch(() => session.value.user?.role === 'admin' || !!session.value.impersonator, (isExempt) => {
    if (isExempt) monitor.releaseForExemptSession()
  })

  nuxtApp.hook('app:mounted', () => {
    window.addEventListener('offline', () => monitor.reportNetworkFailure())
    window.addEventListener('online', () => monitor.checkNow())
    window.addEventListener(APP_EVENTS.networkFailure, () => monitor.reportNetworkFailure())
    window.addEventListener(APP_EVENTS.unstableSystem, () => monitor.reportServerTrouble())
    window.addEventListener(APP_EVENTS.maintenance, () => monitor.reportMaintenance())
    window.addEventListener(APP_EVENTS.responseTime, event => monitor.reportResponseTime(Number((event as CustomEvent<number>).detail)))
    let lastVerifiedAt = Date.now()
    const verifyWhenDue = (): void => {
      if (document.visibilityState !== 'visible') return
      if (state.value !== 'online') return void monitor.verifyNow()
      if (Date.now() - lastVerifiedAt < PERIODIC_CHECK_MS / 2) return
      lastVerifiedAt = Date.now()
      void monitor.verifyNow()
    }
    document.addEventListener('visibilitychange', verifyWhenDue)
    // 16.13.0: offline or in maintenance, coming back to the tab or the window (or a page restored from the browser's
    // history) asks at once whether the site is back
    window.addEventListener('focus', verifyWhenDue)
    window.addEventListener('pageshow', verifyWhenDue)
    setInterval(verifyWhenDue, PERIODIC_CHECK_MS)
    // The service worker forgets a read-only mode after a couple of minutes unless the page says it again
    setInterval(() => {
      if (state.value !== 'online') void tellServiceWorker(state.value)
    }, PERIODIC_CHECK_MS)
    // Its private copies belong to one account: told who is signed in (another account wipes them first)
    watch(() => session.value.user?.id ?? '', (id) => {
      navigator.serviceWorker?.controller?.postMessage({ type: 'identity', id })
    }, { immediate: true })
    // A page opened from the saved copies (offline, maintenance) starts in that mode; one light check then tells the
    // real state and the service worker learns it (it keeps answering from this device until then)
    void askServiceWorkerMode({ type: 'get-mode' }, 'mode', 'online').then(async (saved) => {
      if (saved !== 'online') monitor.restoreSavedState(saved)
      else if (settings.value.maintenance) monitor.reportMaintenance()
      await monitor.verifyNow()
      if (state.value === 'online') await tellServiceWorker('online')
    })
  })
})
