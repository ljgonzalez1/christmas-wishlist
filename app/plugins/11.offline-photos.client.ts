import { useSessionService } from '~/composables/services'
import { useSessionState } from '~/composables/session-state'
import { runWhenSiteReady } from '~/utils/app-events'

/**
 * The installed app keeps every photo the person may see on the device, in every size, opened or not: the list
 * comes from the server and the service worker downloads what it does not have yet, smallest sizes first, in the
 * background (server/assets/sw-template.txt, warmPhotos). Asked again when someone else signs in, when the
 * connection comes back and every hour (16.4: copies made in the background after an upgrade — the profile photos'
 * 16 and 64 px ones — are kept within the hour). The browser is asked not to evict the site's storage. 16.11.1: it
 * starts a few seconds after the page is ready, so the photos on screen load first. 16.13.0: every size, the whole
 * photo too (after every photo's smaller sizes): the whole site, zoom included, works offline.
 */
const REFRESH_EVERY_MS = 60 * 60_000
const START_DELAY_MS = 8000
const LAST_RUN_KEY = 'ln-offline-photos-at'

export default defineNuxtPlugin(() => {
  if (import.meta.dev) return
  const session = useSessionState()
  const sessionService = useSessionService()
  let isRunning = false

  async function keepPhotos(force: boolean): Promise<void> {
    const worker = navigator.serviceWorker?.controller
    if (!worker || !session.value.user || isRunning || !navigator.onLine) return
    const key = `${LAST_RUN_KEY}:${session.value.user.id}`
    try {
      if (!force && Date.now() - Number(localStorage.getItem(key) ?? 0) < REFRESH_EVERY_MS) return
    }
    catch {
      // No storage: ask every time the page decides to
    }
    isRunning = true
    try {
      const { urls } = await sessionService.fetchOfflinePhotos()
      worker.postMessage({ type: 'warm-photos', urls })
      try {
        localStorage.setItem(key, String(Date.now()))
      }
      catch {
        // Fine: asked again next time
      }
    }
    catch {
      // Offline or the server is busy: next time
    }
    finally {
      isRunning = false
    }
  }

  runWhenSiteReady(() => {
    void navigator.storage?.persist?.().catch(() => false)
    void navigator.serviceWorker?.ready.then(() => window.setTimeout(() => void keepPhotos(false), START_DELAY_MS))
    watch(() => session.value.user?.id ?? null, (id, previous) => {
      if (id && id !== previous) void keepPhotos(true)
    })
    window.addEventListener('online', () => void keepPhotos(false))
    window.setInterval(() => void keepPhotos(false), REFRESH_EVERY_MS)
  })
})
