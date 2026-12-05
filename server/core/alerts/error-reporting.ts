import { TUNING } from '#shared/config/tuning'
import { ALERTS } from '#shared/config/alerts'
import { getAppConfig } from '../config/app-config'
import { hasDatabase } from '../database/connection'
import { describeError, logger, readRecentLogLines } from '../logging/logger'
import { requestAlertDispatch } from './alert-dispatcher'
import { getAlertNotifier } from './alert-notifier'
import { queueProblemForMail, recordProblemOccurrence } from './alert-repository'
import { describeProblem, type ProblemContext, type SystemProblem } from './system-problem'

const SECONDS_PER_MINUTE = 60
const MINI_LOG_MAX_LENGTH = TUNING.serverCoreAlertsErrorReporting.MINI_LOG_MAX_LENGTH

/** E-mails only start once the process has been up for the grace period and mail can reach the admin. */
async function isMailQueueOpen(): Promise<boolean> {
  const isPastGrace = process.uptime() >= getAppConfig().ALERT_GRACE_MINUTES * SECONDS_PER_MINUTE
  const notifier = getAlertNotifier()
  return isPastGrace && !!notifier && await notifier.isReady()
}

function buildMiniLog(): string {
  return readRecentLogLines(ALERTS.miniLogLines).join('\n').slice(-MINI_LOG_MAX_LENGTH)
}

async function handleProblem(problem: SystemProblem): Promise<void> {
  try {
    await recordProblemOccurrence(problem)
    if (!(await isMailQueueOpen())) return
    await queueProblemForMail(problem.fingerprint, buildMiniLog())
    requestAlertDispatch()
  }
  catch (error) {
    // The alert store itself failed (e.g. the database is down): the log line is the last resort
    logger.error('system problem could not be recorded', { fingerprint: problem.fingerprint, error: describeError(error) })
  }
}

/**
 * Records a problem described elsewhere (e.g. a volume almost full). An unreachable database is only logged here:
 * the database watch mails it with its own budget and writes it to the admin's log once the database is back.
 */
export function reportProblem(problem: SystemProblem): void {
  logger.error(problem.summary, { fingerprint: problem.fingerprint, kind: problem.kind })
  if (hasDatabase() && problem.kind !== 'database_unreachable') void handleProblem(problem)
}

/** A thrown value the app could not deal with: logged, grouped in the admin's log and queued for the admin's e-mail. */
export function reportSystemProblem(error: unknown, context: ProblemContext): void {
  reportProblem(describeProblem(error, context))
}

/** An error nobody expected while serving a request. */
export function reportUnexpectedError(error: unknown, context: ProblemContext): void {
  reportSystemProblem(error, context)
}
