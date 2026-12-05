import { forgetSnapshots } from './data-snapshots'

/** Browser storage of this site: service-worker caches, localStorage and sessionStorage. */

const PRIVATE_CACHE_PATTERN = /^ln-.*-(media|pages|api)$/

/** The service worker's photo cache (never namespaced by deployment: a photo's address never changes) */
const PHOTO_CACHE = 'ln-media'

function postToServiceWorker(type: 'logout'): void {
  navigator.serviceWorker?.controller?.postMessage({ type })
}

async function deleteCaches(shouldDelete: (name: string) => boolean): Promise<void> {
  if (typeof caches === 'undefined') return
  const names = await caches.keys()
  await Promise.all(names.filter(shouldDelete).map(name => caches.delete(name)))
}

/** After signing out: cached pages, API answers and photos go; the app shell and site assets stay. */
export async function clearPrivateCaches(): Promise<void> {
  if (import.meta.server) return
  forgetSnapshots()
  try {
    postToServiceWorker('logout')
    await deleteCaches(name => PRIVATE_CACHE_PATTERN.test(name))
  }
  catch {
    // Storage may be blocked (private mode): nothing private was cached then
  }
}

function clearStorageExcept(storage: Storage, keptKeys: readonly string[]): void {
  const keptEntries = keptKeys.map(key => ({ key, value: storage.getItem(key) }))
  storage.clear()
  for (const entry of keptEntries) {
    if (entry.value !== null) storage.setItem(entry.key, entry.value)
  }
}

/**
 * Everything this site stored in the browser (a new deployment makes it stale). 16.11.1: but the photos — their
 * addresses never change, so a deployment does not make them stale (before, every upgrade downloaded them all again,
 * the large sizes too, slowing down the photos being looked at). They still go when the person signs out.
 */
export async function purgeSiteData(keptKeys: readonly string[] = []): Promise<void> {
  if (import.meta.server) return
  try {
    await deleteCaches(name => name !== PHOTO_CACHE)
  }
  catch {
    // Cache Storage unavailable: nothing to purge
  }
  for (const storage of [localStorage, sessionStorage]) {
    try {
      clearStorageExcept(storage, keptKeys)
    }
    catch {
      // Storage blocked (private mode)
    }
  }
}

/** A value from Web Storage, or null when storage is blocked. */
export function readStoredValue(storage: 'local' | 'session', key: string): string | null {
  try {
    return (storage === 'local' ? localStorage : sessionStorage).getItem(key)
  }
  catch {
    return null
  }
}

/** Stores a value when Web Storage is available (ignored otherwise: it is only a convenience). */
export function writeStoredValue(storage: 'local' | 'session', key: string, value: string): void {
  try {
    (storage === 'local' ? localStorage : sessionStorage).setItem(key, value)
  }
  catch {
    // Storage blocked (private mode)
  }
}
