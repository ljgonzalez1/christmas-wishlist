import { TUNING } from '#shared/config/tuning'
import { TAB_MARK_KEY } from './session-tabs'
import { SPLASH_SEEN_KEY } from './splash-screen'
import { purgeSiteData, readStoredValue, writeStoredValue } from './site-storage'

const DEPLOYMENT_KEY = 'ln-deployment'
const RELOAD_MARKER_PREFIX = 'ln-deployment-reloaded:'
const MIN_CHECK_INTERVAL_MS = TUNING.appUtilsDeploymentWatcher.MIN_CHECK_INTERVAL_MS

export interface DeploymentWatcher {
  /** Compares the server's deployment id with the last one this browser saw (forced: ignores the interval). */
  checkDeployment(force: boolean): Promise<void>
}

/**
 * A new deployment makes every cache and stored value of this site stale: purge and reload once. 16.11.1: the
 * session is not stale (an upgrade keeps it), so this tab's mark as one of its pages stays — without it, a session
 * without "keep me signed in" took the reload for a restored tab and signed out. Nor does the tree show again.
 */
async function adoptNewDeployment(deploymentId: string): Promise<void> {
  const reloadMarker = `${RELOAD_MARKER_PREFIX}${deploymentId}`
  const alreadyReloaded = readStoredValue('session', reloadMarker) === '1'
  await purgeSiteData([TAB_MARK_KEY, SPLASH_SEEN_KEY])
  writeStoredValue('local', DEPLOYMENT_KEY, deploymentId)
  writeStoredValue('session', reloadMarker, '1')
  if (!alreadyReloaded) window.location.reload()
}

async function compareDeployment(currentId: string): Promise<void> {
  const previousId = readStoredValue('local', DEPLOYMENT_KEY)
  if (previousId === currentId) return
  // First visit from this browser (or storage was cleared): nothing stale to drop
  if (previousId === null) writeStoredValue('local', DEPLOYMENT_KEY, currentId)
  else await adoptNewDeployment(currentId)
}

/**
 * Always confirms with the network (a page restored from a cache may carry an old id) and never purges on a
 * guess: offline or with the server down nothing happens.
 */
export function createDeploymentWatcher(fetchDeploymentId: () => Promise<string>): DeploymentWatcher {
  let isChecking = false
  let lastCheckAt = 0

  async function checkDeployment(force: boolean): Promise<void> {
    if (isChecking || (!force && Date.now() - lastCheckAt < MIN_CHECK_INTERVAL_MS)) return
    isChecking = true
    lastCheckAt = Date.now()
    try {
      const currentId = await fetchDeploymentId()
      if (currentId) await compareDeployment(currentId)
    }
    catch {
      // Unreachable server: try again later
    }
    finally {
      isChecking = false
    }
  }

  return { checkDeployment }
}
