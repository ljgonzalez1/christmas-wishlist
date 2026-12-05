import { runWhenSiteReady } from '~/utils/app-events'
import { listenForInstallEvents } from '~/utils/pwa/install-prompt'
import { registerServiceWorker } from '~/utils/pwa/service-worker'

/**
 * PWA: listen for the install prompt as early as possible and register the service worker once the splash
 * screen is gone, so it never competes with the first load.
 */
export default defineNuxtPlugin(() => {
  listenForInstallEvents()
  runWhenSiteReady(() => void registerServiceWorker())
})
