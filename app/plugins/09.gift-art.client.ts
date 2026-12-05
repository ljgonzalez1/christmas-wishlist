import { useConnectionState } from '~/composables/connectivity'
import { useGiftListVersion } from '~/composables/gift-dialogs'
import { useOwnPaths } from '~/composables/own-paths'
import { useGiftService } from '~/composables/services'
import { APP_EVENTS, runWhenSiteReady } from '~/utils/app-events'

/**
 * The server draws the pictures of money and gift cards in the background (a company's colors, logo and name). This
 * notices when one is ready and refreshes the open lists, which then load the new picture (a new address: no cache
 * keeps the old one). Nobody is told anything. It asks every minute while the page is visible, every few seconds
 * for a while after saving a money gift or gift card, and at once when the page comes back or the connection does.
 */
const SLOW_INTERVAL_MS = 60_000
const FAST_INTERVAL_MS = 4000
const FAST_WINDOW_MS = 90_000

export default defineNuxtPlugin((nuxtApp) => {
  const connection = useConnectionState()
  const { owner } = useOwnPaths()
  const giftService = useGiftService()
  const { invalidateGiftLists } = useGiftListVersion()
  let knownVersion: string | null = null
  let fastUntil = 0
  let timer: number | undefined

  async function compareVersion(): Promise<void> {
    if (!owner.value || connection.value !== 'online' || document.visibilityState !== 'visible') return
    const { version } = await giftService.fetchArtVersion().catch(() => ({ version: knownVersion ?? '' }))
    if (knownVersion !== null && version !== knownVersion) invalidateGiftLists()
    knownVersion = version
  }

  function schedule(): void {
    window.clearTimeout(timer)
    timer = window.setTimeout(() => void compareVersion().finally(schedule), Date.now() < fastUntil ? FAST_INTERVAL_MS : SLOW_INTERVAL_MS)
  }

  function checkNow(): void {
    void compareVersion().finally(schedule)
  }

  nuxtApp.hook('app:mounted', () => {
    runWhenSiteReady(checkNow)
    window.addEventListener(APP_EVENTS.giftArtPending, () => {
      fastUntil = Date.now() + FAST_WINDOW_MS
      schedule()
    })
    window.addEventListener(APP_EVENTS.connectionBack, checkNow)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') checkNow()
    })
    watch(() => owner.value?.id, () => {
      knownVersion = null
      checkNow()
    })
  })
})
