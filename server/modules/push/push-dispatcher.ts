import { getDatabase } from '#server/core/database/connection'
import { isBackgroundPaused, trackBackgroundWork } from '#server/core/async/background-pause'
import { describeError, logger } from '#server/core/logging/logger'
import { getSiteSettings } from '../settings/site-settings-service'
import { claimUnsentNotifications, skipStaleNotifications } from './push-repository'
import { pushNotices } from './push-sender'

/**
 * Turns in-app notices into web pushes. The database announces every new notice (trigger → NOTIFY
 * ln_notification), every app process listens, and the first one to claim a notice sends it (several processes
 * against one PostgreSQL never send twice). A sweep every minute catches anything missed while disconnected.
 * With push switched off, notices are only marked.
 */
const SWEEP_INTERVAL_MS = 60_000
const BATCH_SIZE = 50
let running: Promise<void> | null = null
let isRerunRequested = false

async function dispatchPending(): Promise<void> {
  const database = getDatabase()
  await skipStaleNotifications(database)
  for (;;) {
    const notices = await claimUnsentNotifications(database, BATCH_SIZE)
    if (notices.length === 0) return
    if ((await getSiteSettings()).pushEnabled) await pushNotices(notices)
  }
}

export function requestPushDispatch(): void {
  // Held during a backup or a restore (16.7.0): the minute's sweep picks the notices up afterwards
  if (isBackgroundPaused()) return
  if (running) {
    isRerunRequested = true
    return
  }
  running = trackBackgroundWork(dispatchPending())
    .catch(error => logger.warn('push dispatch failed', { error: describeError(error) }))
    .finally(() => {
      running = null
      if (isRerunRequested) {
        isRerunRequested = false
        requestPushDispatch()
      }
    })
}

/** @returns the sweep timer, so the process can stop it on shutdown */
/** Listens for new notices on the current pool (again after a restore reopened it, 16.7.0). */
export function listenForNotices(): void {
  getDatabase().listen('ln_notification', () => requestPushDispatch())
    .catch(error => logger.warn('push: listening for notices failed (the sweep still runs)', { error: describeError(error) }))
}

export function startPushDispatch(): NodeJS.Timeout {
  listenForNotices()
  requestPushDispatch()
  const timer = setInterval(requestPushDispatch, SWEEP_INTERVAL_MS)
  timer.unref()
  return timer
}
