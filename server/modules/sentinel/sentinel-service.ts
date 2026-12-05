import { WATCH } from '#shared/config/watch'
import { startRepeatingTask } from '#server/core/async/repeating-task'
import { getAppConfig } from '#server/core/config/app-config'
import { getBootstrap, reloadBootstrap } from '#server/core/config/bootstrap-file'
import { closeDatabase } from '#server/core/database/connection'
import { describeError, logger } from '#server/core/logging/logger'
import { refreshContactSnapshot } from '../watch/contact-snapshot'
import { probeDatabase } from '../watch/database-probe'
import { createOutageWatch, type OutageWatch } from '../watch/outage-watch'
import { getNetworkSettings, loadNetworkSettings } from '../infrastructure/network-settings-service'
import { prepareLocalState } from '../watch/watch-state-file'
import { isSentinelActive, refreshSetupInstant } from './sentinel-activation'
import { probeApi, probePages } from './sentinel-probes'
import { listWatchedRoutes, type WatchedRoutes } from './sentinel-routes'

/**
 * The sentinel container: copies the mail settings, the admin's address and the site's addresses from the database
 * (and again whenever they change), then checks the database, the API and the pages every minute. Three
 * independent watches, each with its own e-mail budget; none mails before setup finished 30 minutes ago.
 */
const SECOND_MS = 1000

function createSentinelWatch(watchId: string, kind: 'database_unreachable' | 'api_unreachable' | 'pages_unreachable'): OutageWatch {
  return createOutageWatch({ watchId, kind, watcher: 'sentinel', isMailingActive: isSentinelActive })
}

function readRoutes(): WatchedRoutes {
  return listWatchedRoutes(getNetworkSettings(), getAppConfig().SENTINEL_TARGET_URL)
}

/** The app writes bootstrap.json (setup, or the admin changing the database): follow it. */
async function followBootstrap(): Promise<void> {
  const previous = JSON.stringify(getBootstrap().database)
  if (JSON.stringify(reloadBootstrap().database) !== previous) await closeDatabase()
}

async function syncFromDatabase(): Promise<void> {
  try {
    await followBootstrap()
    await refreshContactSnapshot()
    await refreshSetupInstant()
    await loadNetworkSettings()
  }
  catch (error) {
    logger.debug('sentinel could not copy settings (database down?)', { error: describeError(error) })
  }
}

/** @returns the timers, so the process can stop them on shutdown */
export async function startSentinel(): Promise<NodeJS.Timeout[]> {
  await prepareLocalState()
  await syncFromDatabase()
  const routes = readRoutes()
  logger.info('sentinel watching', { pages: routes.pages.map(route => route.baseUrl.origin).join(', '), api: routes.api.map(route => route.baseUrl.origin).join(', ') })
  const databaseWatch = createSentinelWatch('sentinel-database', 'database_unreachable')
  const apiWatch = createSentinelWatch('sentinel-api', 'api_unreachable')
  const pagesWatch = createSentinelWatch('sentinel-pages', 'pages_unreachable')
  const interval = WATCH.sentinel.checkSeconds * SECOND_MS
  return [
    startRepeatingTask('sentinel sync', WATCH.sentinel.contactSyncSeconds * SECOND_MS, syncFromDatabase),
    startRepeatingTask('sentinel database', interval, async () => databaseWatch.recordOutcome(await probeDatabase())),
    startRepeatingTask('sentinel api', interval, async () => apiWatch.recordOutcome(await probeApi(readRoutes().api))),
    startRepeatingTask('sentinel pages', interval, async () => pagesWatch.recordOutcome(await probePages(readRoutes().pages))),
  ]
}
