import { describeError, logger } from '../logging/logger'
import { isBackgroundPaused, trackBackgroundWork } from './background-pause'

/**
 * Runs a task now and then every interval; a run never overlaps the previous one and a failure is only logged.
 * While a backup or a restore holds the background work (16.7.0) the turns are skipped.
 * @returns the timer, so the process can stop it on shutdown (a running turn is tracked as background work, which
 * the shutdown waits for: waitForBackgroundIdle)
 */
export function startRepeatingTask(name: string, intervalMs: number, task: () => Promise<void>): NodeJS.Timeout {
  let isRunning = false
  const runOnce = async (): Promise<void> => {
    if (isRunning || isBackgroundPaused()) return
    isRunning = true
    try {
      await trackBackgroundWork(task())
    }
    catch (error) {
      logger.error('background task failed', { task: name, error: describeError(error) })
    }
    finally {
      isRunning = false
    }
  }
  void runOnce()
  const timer = setInterval(() => void runOnce(), intervalMs)
  timer.unref()
  return timer
}
