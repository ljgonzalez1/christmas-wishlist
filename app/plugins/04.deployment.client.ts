import { useSiteService } from '~/composables/services'
import { runWhenSiteReady } from '~/utils/app-events'
import { createDeploymentWatcher } from '~/utils/deployment-watcher'

interface ServiceWorkerNotice {
  type?: unknown
  id?: unknown
}

/**
 * Deployment id (code + schema + database identity). The server already rejects sessions and links of another
 * deployment; the browser drops its own caches when the id changes. Checked after load, whenever the tab becomes
 * visible again and when the service worker announces a change.
 */
export default defineNuxtPlugin((nuxtApp) => {
  const siteService = useSiteService()
  const watcher = createDeploymentWatcher(async () => (await siteService.fetchSiteSettings()).deploymentId)

  nuxtApp.hook('app:mounted', () => {
    runWhenSiteReady(() => void watcher.checkDeployment(true))
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') void watcher.checkDeployment(false)
    })
    navigator.serviceWorker?.addEventListener('message', (event: MessageEvent<ServiceWorkerNotice>) => {
      if (event.data?.type === 'deployment') void watcher.checkDeployment(true)
    })
  })
})
