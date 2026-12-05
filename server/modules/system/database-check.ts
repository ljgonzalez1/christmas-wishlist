import { TUNING } from '#shared/config/tuning'
import { runWithTimeLimit } from '#server/core/async/time-limit'
import { getDatabase } from '#server/core/database/connection'
import { pingDatabase } from './system-repository'

/**
 * "Does the database answer?" for the health checks (Docker, proxies, monitors, every open tab's connection
 * monitor): one shared ping at a time, its answer reused for a moment, and a time limit, so a burst of checks never
 * queues on the connection pool and a slow database is reported as down quickly instead of hanging the check.
 */
const ANSWER_REUSE_MS = TUNING.serverModulesSystemDatabaseCheck.ANSWER_REUSE_MS
const PING_LIMIT_MS = TUNING.serverModulesSystemDatabaseCheck.PING_LIMIT_MS
let lastAnswer: { at: number, isAnswering: boolean } | null = null
let pending: Promise<boolean> | null = null

async function pingOnce(): Promise<boolean> {
  try {
    await runWithTimeLimit(pingDatabase(getDatabase()), PING_LIMIT_MS, 'database ping')
    return true
  }
  catch {
    return false
  }
}

export function isDatabaseAnswering(): Promise<boolean> {
  if (lastAnswer && Date.now() - lastAnswer.at < ANSWER_REUSE_MS) return Promise.resolve(lastAnswer.isAnswering)
  pending ??= pingOnce()
    .then((isAnswering) => {
      lastAnswer = { at: Date.now(), isAnswering }
      return isAnswering
    })
    .finally(() => {
      pending = null
    })
  return pending
}
