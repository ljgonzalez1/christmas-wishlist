import { WATCH } from '#shared/config/watch'
import { recordProblemOccurrence } from '#server/core/alerts/alert-repository'
import { describeCondition } from '#server/core/alerts/system-problem'
import { startRepeatingTask } from '#server/core/async/repeating-task'
import { describeError, logger } from '#server/core/logging/logger'
import { refreshContactSnapshot } from './contact-snapshot'
import { probeDatabase } from './database-probe'
import { createOutageWatch } from './outage-watch'

/**
 * The app pings its database every minute. An outage is mailed with this watch's OWN budget (never through the
 * problem digest); once the database is back, the outage is written to Administration → System.
 */
const DATABASE_WATCH_ID = 'app-database'

async function recordOutageInLog(failingSince: Date, recoveredAt: Date, technical: string): Promise<void> {
  const summary = `Database unreachable from ${failingSince.toISOString()} to ${recoveredAt.toISOString()}`
  await recordProblemOccurrence(describeCondition('database_unreachable', DATABASE_WATCH_ID, summary, technical))
}

const databaseWatch = createOutageWatch({
  watchId: DATABASE_WATCH_ID,
  kind: 'database_unreachable',
  watcher: 'app',
  isMailingActive: () => Promise.resolve(true),
  onRecovered: recordOutageInLog,
})

async function refreshContactQuietly(): Promise<void> {
  try {
    await refreshContactSnapshot()
  }
  catch (error) {
    logger.warn('mail settings could not be copied for outage notices', { error: describeError(error) })
  }
}

async function checkDatabase(): Promise<void> {
  const outcome = await probeDatabase()
  if (outcome.isHealthy) await refreshContactQuietly()
  await databaseWatch.recordOutcome(outcome)
}

/** Started once the app is up (it cannot start without its database). */
export function startDatabaseWatch(): NodeJS.Timeout {
  return startRepeatingTask('database watch', WATCH.appDatabaseCheckSeconds * 1000, checkDatabase)
}
