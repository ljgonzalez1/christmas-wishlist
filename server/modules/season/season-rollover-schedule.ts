import { TUNING } from '#shared/config/tuning'
import { startRepeatingTask } from '#server/core/async/repeating-task'
import { applySeasonRollover } from './season-rollover-service'

/** @returns the timer, so the process can stop it on shutdown */
export function startSeasonRollover(): NodeJS.Timeout {
  return startRepeatingTask('season rollover', TUNING.serverModulesSeasonRollover.CHECK_INTERVAL_MS, () => applySeasonRollover())
}
