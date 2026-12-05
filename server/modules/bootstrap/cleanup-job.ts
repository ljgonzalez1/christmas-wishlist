import { closeExpiredMaintenance } from '../settings/site-settings-service'
import { TUNING } from '#shared/config/tuning'
import { getDatabase } from '#server/core/database/connection'
import { reportSystemProblem } from '#server/core/alerts/error-reporting'
import { describeError, logger } from '#server/core/logging/logger'
import { assignMissingDefaultAvatars } from '../images/default-avatar'
import { deleteImageRow, listOrphanImages } from '../images/image-repository'
import { removeImage } from '../images/image-service'
import { deleteArchivesByKey, listExpiredArchiveKeys } from '../mail/mail-archive-repository'
import { deleteStoredFile } from '../storage/file-store'
import { forgetStoreFile, listDisposableStoreFiles } from '../storage/store-file-repository'
import { sweepStoredFiles } from '../storage/storage-sweep'
import { CLOSING_GRACE_SECONDS, IDLE_SECONDS } from '../auth/session-lifetime'
import { revokeAbandonedSessions } from '../auth/session-repository'
import { deleteExpiredRecords, expireSplitInvitations } from './cleanup-repository'
import { isBackgroundPaused, trackBackgroundWork } from '#server/core/async/background-pause'

/**
 * Every ten minutes: expired rows, sessions left behind (no "keep me signed in" and no open page), expired e-mail web
 * copies, expired copies of the log, drawings nobody used for months, photos of abandoned forms, missing default
 * avatars and, once a day, the files of the buckets no row needs any more (storage-sweep). Each step runs on its own: one failing (the file store down, say) never stops the others.
 */
const CLEANUP_INTERVAL_MS = TUNING.serverModulesBootstrapCleanupJob.CLEANUP_INTERVAL_MS
const ARCHIVE_BATCH = TUNING.serverModulesBootstrapCleanupJob.ARCHIVE_BATCH
const ORPHAN_BATCH = TUNING.serverModulesBootstrapCleanupJob.ORPHAN_BATCH
const ORPHAN_AGE_HOURS = TUNING.serverModulesBootstrapCleanupJob.ORPHAN_AGE_HOURS
const UNUSED_ART_DAYS = TUNING.serverModulesBootstrapCleanupJob.UNUSED_ART_DAYS
const STORE_FILE_BATCH = TUNING.serverModulesBootstrapCleanupJob.STORE_FILE_BATCH
const SWEEP_INTERVAL_MS = TUNING.serverModulesBootstrapCleanupJob.STORAGE_SWEEP_INTERVAL_MS
const SWEEP_FIRST_DELAY_MS = TUNING.serverModulesBootstrapCleanupJob.STORAGE_SWEEP_FIRST_DELAY_MS
let running: Promise<void> | null = null
/** The full bucket sweep is slow (it lists every file): once a day, the first an hour after starting */
let nextSweepAt = Date.now() + SWEEP_FIRST_DELAY_MS

async function sweepBucketsWhenDue(): Promise<void> {
  if (Date.now() < nextSweepAt) return
  nextSweepAt = Date.now() + SWEEP_INTERVAL_MS
  await sweepStoredFiles()
}

async function deleteExpiredWebCopies(): Promise<void> {
  const objectKeys = await listExpiredArchiveKeys(getDatabase(), ARCHIVE_BATCH)
  for (const objectKey of objectKeys) await deleteStoredFile('app', objectKey).catch(() => {})
  if (objectKeys.length > 0) await deleteArchivesByKey(getDatabase(), objectKeys)
}

async function deleteOrphanPhotos(): Promise<void> {
  for (const orphan of await listOrphanImages(getDatabase(), ORPHAN_AGE_HOURS, ORPHAN_BATCH)) {
    await removeImage(orphan.ownerId, orphan.id).catch(() => deleteImageRow(getDatabase(), orphan.id))
  }
}

/** Copies of the log past their expiry and shared drawings unused for months (a later use draws them again). */
async function deleteDisposableStoreFiles(): Promise<void> {
  for (const { bucket, key } of await listDisposableStoreFiles(getDatabase(), UNUSED_ART_DAYS, STORE_FILE_BATCH)) {
    await deleteStoredFile(bucket, key)
    await forgetStoreFile(getDatabase(), bucket, key)
  }
}

const STEPS: readonly [string, () => Promise<unknown>][] = [
  ['expired records', () => deleteExpiredRecords(getDatabase())],
  ['abandoned sessions', () => revokeAbandonedSessions(getDatabase(), CLOSING_GRACE_SECONDS, IDLE_SECONDS)],
  ['split invitations', () => expireSplitInvitations(getDatabase())],
  ['e-mail web copies', deleteExpiredWebCopies],
  ['store files', deleteDisposableStoreFiles],
  ['orphan photos', deleteOrphanPhotos],
  ['bucket sweep', sweepBucketsWhenDue],
  ['default avatars', assignMissingDefaultAvatars],
  ['ended maintenance', closeExpiredMaintenance],
]

/** Every step, each on its own; the first failure is thrown once all of them ran. */
export async function runCleanup(): Promise<void> {
  let firstFailure: unknown = null
  for (const [name, step] of STEPS) {
    try {
      await step()
    }
    catch (error) {
      logger.warn('cleanup step failed', { step: name, error: describeError(error) })
      firstFailure ??= error
    }
  }
  if (firstFailure) throw firstFailure
}

/** @returns the timer, so the process can stop it on shutdown */
export function scheduleCleanup(): NodeJS.Timeout {
  const timer = setInterval(() => {
    // A round still running (slow storage): this tick is skipped rather than piling up
    if (running || isBackgroundPaused()) return
    running = trackBackgroundWork(runCleanup())
      .catch((error) => {
        logger.error('cleanup failed', { error: describeError(error) })
        reportSystemProblem(error, { component: 'cleanup' })
      })
      .finally(() => {
        running = null
      })
  }, CLEANUP_INTERVAL_MS)
  timer.unref()
  return timer
}
