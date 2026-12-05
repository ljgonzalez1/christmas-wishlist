import { buildMemberPath } from '#shared/constants/routes'
import { useConnectionState } from '~/composables/connectivity'
import { useOwnPaths } from '~/composables/own-paths'
import { useMemberService } from '~/composables/services'
import { APP_EVENTS, runWhenSiteReady } from '~/utils/app-events'
import { isConstrainedConnection } from '~/utils/connectivity-probe'

/** At most once every ten minutes per tab (at once when the connection or the site comes back) */
const WARM_INTERVAL_MS = 10 * 60_000
const FIRST_WARM_DELAY_MS = 4000
const MEMBER_PAGE_LIMIT = 200

/**
 * Smart preloading for members, while the device is idle and the connection is good (never with data saver or a
 * 2G link): the code of the pages they visit, and a saved copy of EVERY page they can open offline or during
 * maintenance with its photos (home, the summary, explore, their list, reservations, finances, settings, profile, about, and the
 * page of every family member: their available, requested and claimed gifts), kept by the service worker. It also
 * asks the browser to keep those copies (persistent storage) where that never shows a question (an installed app,
 * or a browser that decides by itself).
 */
export default defineNuxtPlugin((nuxtApp) => {
  const connection = useConnectionState()
  const { owner, buildOwnPagePath } = useOwnPaths()
  const memberService = useMemberService()
  let lastWarmAt = 0

  async function listLikelyPaths(): Promise<string[]> {
    const own = [buildOwnPagePath('list'), buildOwnPagePath('summary'), buildOwnPagePath('reservations'), '/', '/explore', buildOwnPagePath('finances'), buildOwnPagePath('settings'), '/me', '/about']
    const family = await memberService.listFamily().then(list => list.items, () => [])
    return [...new Set([...own, ...family.slice(0, MEMBER_PAGE_LIMIT).map(member => buildMemberPath(member.publicId))])]
  }

  function warm(isForced = false): void {
    const worker = navigator.serviceWorker?.controller
    if (!owner.value || !worker || connection.value !== 'online' || isConstrainedConnection()) return
    if (!isForced && Date.now() - lastWarmAt < WARM_INTERVAL_MS) return
    lastWarmAt = Date.now()
    const whenIdle = window.requestIdleCallback ?? ((callback: () => void) => window.setTimeout(callback, 1500))
    whenIdle(() => {
      void listLikelyPaths().then((paths) => {
        for (const path of paths.slice(0, 8)) void preloadRouteComponents(path).catch(() => undefined)
        worker.postMessage({ type: 'warm', paths })
      })
    }, { timeout: 10_000 })
  }

  /** Firefox (outside an installed app) would ask the person: there it is left to the browser. */
  function keepCopiesOnDevice(): void {
    const isInstalled = window.matchMedia?.('(display-mode: standalone)').matches ?? false
    if (!navigator.storage?.persist || (!isInstalled && /Firefox\//.test(navigator.userAgent))) return
    void navigator.storage.persisted().then(isKept => (isKept ? true : navigator.storage.persist())).catch(() => undefined)
  }

  // Signing in (or another account) warms soon, and asks to keep the copies (created with the plugin: app-long)
  watch(() => owner.value?.publicId ?? null, (publicId, previous) => {
    if (!publicId) return
    keepCopiesOnDevice()
    if (previous !== undefined) window.setTimeout(() => warm(true), FIRST_WARM_DELAY_MS)
  }, { immediate: true })

  nuxtApp.hook('app:mounted', () => {
    runWhenSiteReady(() => window.setTimeout(warm, FIRST_WARM_DELAY_MS))
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') warm()
    })
    window.addEventListener(APP_EVENTS.connectionBack, () => warm(true))
    navigator.serviceWorker?.addEventListener('controllerchange', () => window.setTimeout(warm, FIRST_WARM_DELAY_MS))
  })
})
