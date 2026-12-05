import { TUNING } from '#shared/config/tuning'
import { startRepeatingTask } from '#server/core/async/repeating-task'
import { waitForBackgroundIdle } from '#server/core/async/background-pause'
import { clearWorkRoot } from '#server/modules/backups/backup-config'
import { startBackupSchedule } from '#server/modules/backups/backup-schedule-service'
import { refreshImagePresence } from '#server/modules/images/image-presence'
import type { H3Event } from 'h3'
import { scheduleAlertDispatch } from '#server/core/alerts/alert-dispatcher'
import { registerAlertNotifier } from '#server/core/alerts/alert-notifier'
import { reportUnexpectedError } from '#server/core/alerts/error-reporting'
import { closeDatabase } from '#server/core/database/connection'
import { isSentinelProcess } from '#server/core/deployment/process-role'
import { getDeploymentId } from '#server/core/deployment/deployment-identity'
import { trackStartup } from '#server/core/deployment/startup-state'
import { isAppError } from '#server/core/errors/app-errors'
import { getClientIp } from '#server/core/http/client-info'
import { registerSiteDefaultLocale } from '#server/core/i18n/request-locale'
import { closeLogFile } from '#server/core/logging/log-file'
import { describeError, logger, setLogLevel } from '#server/core/logging/logger'
import { getAppConfig } from '#server/core/config/app-config'
import { subscribeToSetupCompletion } from '#server/modules/setup/setup-events'
import { runStartup, startSiteServices } from '#server/modules/bootstrap/startup'
import { scheduleCleanup } from '#server/modules/bootstrap/cleanup-job'
import { assignMissingDefaultAvatars } from '#server/modules/images/default-avatar'
import { startPushDispatch } from '#server/modules/push/push-dispatcher'
import { startArtDrawing, stopArtDrawing } from '#server/modules/card-art/art-worker'
import { mailAlertNotifier } from '#server/modules/mail/mail-alert-notifier'
import { getLastKnownDefaultLocale } from '#server/modules/settings/site-settings-service'
import { startSentinel } from '#server/modules/sentinel/sentinel-service'
import { startDatabaseWatch } from '#server/modules/watch/database-watch'
import { startReminderSchedule } from '#server/modules/reminders/reminder-schedule'
import { startSeasonRollover } from '#server/modules/season/season-rollover-schedule'

/**
 * Wires the process: start-up (failing ends the process so Docker restarts it), the database watch, the admin's
 * e-mail alerts, reminders, the season rollover, the money and gift card pictures, the request log, the deployment header and a clean shutdown. While
 * the setup is pending only the setup answers; its last step starts the rest. The sentinel role only watches.
 */
const PHOTO_PRESENCE_INTERVAL_MS = 6 * 3_600_000
/** Time for the fatal line to reach the log before the process ends */
const EXIT_AFTER_FATAL_LOG_MS = 300
/** On shutdown, how long the running background work may take to finish before the database closes (Docker waits 10 s) */
const SHUTDOWN_DRAIN_MS = 7_000
const QUIET_PATH = /^\/(?:_nuxt\/|_api\/v1\/health(?:\/live)?$)/
const SLOW_REQUEST_MS = TUNING.serverPlugins01Bootstrap.SLOW_REQUEST_MS

function logRequest(event: H3Event): void {
  const path = event.path.split('?')[0] ?? '/'
  if (QUIET_PATH.test(path)) return
  const status = event.node.res.statusCode
  const account = event.context.auth?.account
  const fields = {
    method: event.method, path, status, ms: Date.now() - (event.context.startedAt ?? Date.now()), ip: getClientIp(event),
    user: account?.username ?? null,
  }
  if (status >= 500) logger.error('request', fields)
  else if (event.method !== 'GET' || status >= 400 || fields.ms > SLOW_REQUEST_MS) logger.info('request', fields)
  else logger.debug('request', fields)
}

declare module 'h3' {
  interface H3EventContext {
    startedAt?: number
  }
}

/**
 * 16.13.1: no new turn starts, and the turns already running (cleanup, reminders, pictures…) get a moment to finish
 * before the database and the log close under them.
 */
async function stopBackgroundWork(timers: NodeJS.Timeout[]): Promise<void> {
  for (const timer of timers) clearInterval(timer)
  if (!(await waitForBackgroundIdle(SHUTDOWN_DRAIN_MS))) logger.warn('shutdown: background work still running, closing anyway')
}

function failStartup(error: unknown): void {
  logger.error('FATAL START-UP ERROR', { error: describeError(error) })
  setTimeout(() => process.exit(1), EXIT_AFTER_FATAL_LOG_MS)
}

function startSentinelRole(nitroApp: Parameters<Parameters<typeof defineNitroPlugin>[0]>[0]): void {
  setLogLevel(getAppConfig().LOG_LEVEL)
  const timers: NodeJS.Timeout[] = []
  startSentinel().then(started => timers.push(...started), failStartup)
  nitroApp.hooks.hook('close', async () => {
    await stopBackgroundWork(timers)
    await closeDatabase()
  })
}

export default defineNitroPlugin((nitroApp) => {
  if (import.meta.prerender) return
  if (isSentinelProcess()) {
    startSentinelRole(nitroApp)
    return
  }
  registerAlertNotifier(mailAlertNotifier)
  // What a backup or a restore cut short by a restart left in its work folder (16.7.0)
  clearWorkRoot().catch(error => logger.warn('backup work folder not emptied', { error: describeError(error) }))
  registerSiteDefaultLocale(getLastKnownDefaultLocale)
  const startup = runStartup()
  trackStartup(startup.then(() => undefined))
  const timers: NodeJS.Timeout[] = []
  const startSiteTimers = (): void => {
    timers.push(scheduleCleanup(), scheduleAlertDispatch(), startDatabaseWatch(), startReminderSchedule(), startSeasonRollover(), startPushDispatch(), startArtDrawing())
    // 16.7.0: automatic backups (off until the admin turns them on) and the check of the photos' files
    timers.push(startBackupSchedule(), startRepeatingTask('photo presence', PHOTO_PRESENCE_INTERVAL_MS, refreshImagePresence))
    // The setup's administrator and any account left without a picture get the default one right away
    assignMissingDefaultAvatars().catch(error => logger.warn('default avatars not assigned yet', { error: describeError(error) }))
  }
  startup.then((outcome) => {
    if (outcome === 'ready') startSiteTimers()
    else subscribeToSetupCompletion(() => startSiteServices().then(startSiteTimers, failStartup))
  }, failStartup)
  nitroApp.hooks.hook('error', (error, context) => {
    const statusCode = (error as { statusCode?: number }).statusCode ?? 500
    const cause = (error as { cause?: unknown }).cause ?? error
    // Expected HTTP failures were translated by the API boundary; unexpected ones were already reported there.
    if (statusCode >= 500 && !isAppError(cause)) reportUnexpectedError(cause, { path: context.event?.path, method: context.event?.method })
  })
  nitroApp.hooks.hook('request', (event) => {
    event.context.startedAt = Date.now()
    // Set before any handler runs: a handler that streams its answer (a file, the password list) or a HEAD request
    // has already sent the headers by the time a response hook would run
    const deploymentId = getDeploymentId()
    if (deploymentId && !event.node.res.headersSent) event.node.res.setHeader('x-deployment-id', deploymentId)
  })
  nitroApp.hooks.hook('afterResponse', logRequest)
  nitroApp.hooks.hook('close', async () => {
    stopArtDrawing()
    await stopBackgroundWork(timers)
    await closeLogFile()
    await closeDatabase()
  })
})
