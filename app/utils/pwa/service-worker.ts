import { TUNING } from '#shared/config/tuning'

const UPDATE_INTERVAL_MS = TUNING.appUtilsPwaServiceWorker.UPDATE_INTERVAL_MS

function checkForUpdates(registration: ServiceWorkerRegistration): void {
  if (!navigator.onLine) return
  registration.update().catch(() => {
    // Offline or the server is restarting: the next check retries
  })
  navigator.serviceWorker.controller?.postMessage({ type: 'check-assets' })
}

/**
 * While developing there is no service worker: any one installed before on this host (a production build at the
 * same address) is unregistered and its caches deleted, or it would keep answering the dev server's files.
 */
async function removeServiceWorkers(): Promise<void> {
  if (!('serviceWorker' in navigator)) return
  try {
    for (const registration of await navigator.serviceWorker.getRegistrations()) await registration.unregister()
    if ('caches' in window) for (const name of await caches.keys()) await caches.delete(name)
  }
  catch {
    // Nothing to remove, or the browser refused: the dev server's /sw.js removes itself anyway
  }
}

/** Registers /sw.js (after the first load) and keeps it and the site assets up to date. */
export async function registerServiceWorker(): Promise<void> {
  if (import.meta.dev) return await removeServiceWorkers()
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return
  try {
    const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' })
    void navigator.serviceWorker.ready.then(ready => ready.active?.postMessage({ type: 'check-assets' }))
    window.addEventListener('online', () => checkForUpdates(registration))
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') checkForUpdates(registration)
    })
    window.setInterval(() => checkForUpdates(registration), UPDATE_INTERVAL_MS)
  }
  catch {
    // Unsupported or blocked: the site works without a service worker
  }
}
