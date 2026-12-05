import { ALERTS } from '#shared/config/alerts'
import { isBackgroundPaused, trackBackgroundWork } from '../async/background-pause'
import { getAppConfig } from '../config/app-config'
import { describeError, logger } from '../logging/logger'
import { hasQueuedProblems, listQueuedProblems, readAlertMailHistory, recordAlertMail, removeQueuedProblems } from './alert-repository'
import { getAlertNotifier } from './alert-notifier'

const MILLISECONDS_PER_MINUTE = 60_000

let isDispatching = false
/** When the last digest failed: new problems keep arriving, but the mail server is not asked again at once */
let failedAt = 0

/** Whether the limits allow another e-mail now (at most one per interval and a few per day). */
async function isMailAllowedNow(): Promise<boolean> {
  const config = getAppConfig()
  const history = await readAlertMailHistory()
  if (history.sentLastDay >= config.ALERT_EMAILS_PER_DAY) return false
  if (!history.lastSentAt) return true
  return Date.now() - history.lastSentAt.getTime() >= config.ALERT_EMAIL_MIN_INTERVAL_MINUTES * MILLISECONDS_PER_MINUTE
}

/** Sends one digest with the waiting problems if the limits allow it; what was sent leaves the queue. */
async function dispatchQueuedProblems(): Promise<void> {
  const notifier = getAlertNotifier()
  if (!notifier || !(await hasQueuedProblems()) || !(await isMailAllowedNow()) || !(await notifier.isReady())) return
  const problems = await listQueuedProblems(ALERTS.problemsPerMail)
  await notifier.sendDigest(problems)
  await recordAlertMail(problems.length)
  await removeQueuedProblems(problems.map(problem => problem.fingerprint))
}

async function runDispatch(): Promise<void> {
  if (isBackgroundPaused()) return
  if (isDispatching || Date.now() - failedAt < ALERTS.retryAfterFailureMinutes * MILLISECONDS_PER_MINUTE) return
  isDispatching = true
  try {
    await trackBackgroundWork(dispatchQueuedProblems())
    failedAt = 0
  }
  catch (error) {
    // Nothing leaves the queue: a later check tries again (not before the pause, the server said no)
    failedAt = Date.now()
    logger.error('alert e-mail could not be sent', { error: describeError(error), retryInMinutes: ALERTS.retryAfterFailureMinutes })
  }
  finally {
    isDispatching = false
  }
}

/** Asks for a dispatch soon (new problem queued). */
export function requestAlertDispatch(): void {
  void runDispatch()
}

/** @returns the timer, so the process can stop it on shutdown */
export function scheduleAlertDispatch(): NodeJS.Timeout {
  const timer = setInterval(() => void runDispatch(), ALERTS.dispatchCheckMinutes * MILLISECONDS_PER_MINUTE)
  timer.unref()
  return timer
}
