import { WATCH } from '#shared/config/watch'
import { runWithTimeLimit } from '#server/core/async/time-limit'
import { getDatabase } from '#server/core/database/connection'
import { describeError } from '#server/core/logging/logger'
import { pingDatabase } from '../system/system-repository'
import type { ProbeOutcome } from './outage-watch'

/** "SELECT 1" with a time limit: a database that hangs counts as down, like one that refuses connections. */
export async function probeDatabase(): Promise<ProbeOutcome> {
  try {
    await runWithTimeLimit(pingDatabase(getDatabase()), WATCH.probeTimeoutMs, 'database ping')
    return { isHealthy: true, technical: '' }
  }
  catch (error) {
    return { isHealthy: false, technical: `PostgreSQL: ${describeError(error)}` }
  }
}
