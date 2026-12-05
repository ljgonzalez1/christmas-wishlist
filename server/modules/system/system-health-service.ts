import { TUNING } from '#shared/config/tuning'
import type { SystemHealth } from '#shared/contracts/common'
import { isSetupComplete } from '#server/core/config/bootstrap-file'
import { runWithTimeLimit } from '#server/core/async/time-limit'
import { isFileStoreWritable } from '../storage/file-store'
import { isDatabaseAnswering } from './database-check'

/**
 * What the site tells people about its own health ("the system is unstable, please come back later"): down when
 * the database does not answer, degraded when the photo folder cannot be written. Cached briefly.
 */
const HEALTH_CACHE_MS = TUNING.systemHealth.HEALTH_CACHE_MS
const STORAGE_CHECK_MS = TUNING.systemHealth.STORAGE_CHECK_MS

let cachedHealth: { checkedAt: number, health: SystemHealth } | null = null
let storageCheck: { checkedAt: number, isReachable: boolean } | null = null

/** A store that does not answer in time counts as unreachable. */
const STORAGE_LIMIT_MS = TUNING.systemHealth.STORAGE_LIMIT_MS
let healthInFlight: Promise<SystemHealth> | null = null
let storageCheckInFlight: Promise<void> | null = null

/**
 * The last known answer at once; when it is old, a new check (write, read back, delete a small file) runs in the
 * background. The site settings every page loads carry this health: they never wait for the file store (that wait
 * made /api/v1/settings take seconds every 30 s). Until the first check ends the store counts as reachable.
 */
function readStorageReachability(): boolean {
  const isStale = !storageCheck || Date.now() - storageCheck.checkedAt > STORAGE_CHECK_MS
  if (isStale && !storageCheckInFlight) {
    storageCheckInFlight = runWithTimeLimit(isFileStoreWritable(), STORAGE_LIMIT_MS, 'storage check')
      .catch(() => false)
      .then((isReachable) => {
        storageCheck = { checkedAt: Date.now(), isReachable }
      })
      .finally(() => {
        storageCheckInFlight = null
      })
  }
  return storageCheck?.isReachable ?? true
}

/** Before the setup is complete there is nothing to be unhealthy about: the setup itself answers. */
async function measureHealth(): Promise<SystemHealth> {
  if (!isSetupComplete()) return { state: 'ok', reason: null }
  if (!(await isDatabaseAnswering())) return { state: 'down', reason: 'database' }
  return readStorageReachability() ? { state: 'ok', reason: null } : { state: 'degraded', reason: 'storage' }
}

/** Callers arriving together share one measurement. */
export async function getSystemHealth(): Promise<SystemHealth> {
  if (cachedHealth && Date.now() - cachedHealth.checkedAt < HEALTH_CACHE_MS) return cachedHealth.health
  healthInFlight ??= measureHealth()
    .then((health) => {
      cachedHealth = { checkedAt: Date.now(), health }
      return health
    })
    .finally(() => {
      healthInFlight = null
    })
  return await healthInFlight
}
