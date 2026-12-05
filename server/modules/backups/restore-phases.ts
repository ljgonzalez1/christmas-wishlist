import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { APP_VERSION } from '#shared/constants/app'
import { openZipArchive, type ZipArchive } from '#server/core/archive/zip-reader'
import { getDatabase } from '#server/core/database/connection'
import type { AuthContext } from '../auth/auth-context'
import type { readBackupLimits } from './backup-config'
import { captureSite, closeSite, estimateDumpBytes, freezeForCopy, RATES, type Capture, type SiteClosure } from './backup-capture'
import { assertJobPossible, assertSchemaReplaceable } from './backup-checks'
import type { JobControl } from './backup-job'
import { adoptBackupKeys, describeAdoption, undoKeyAdoption, type KeyAdoption } from './backup-keys'
import { packageCapture, publishBackup } from './backup-package'
import { listAppliedMigrations, type BackupRecord } from './backup-repository'
import { fetchBackupArchive } from './backup-store'
import type { FrozenDatabase } from './database-freeze'
import { finishRestoredSite, verifyRestoredDatabase } from './restore-aftercare'
import { loadDatabase } from './restore-database'
import { applyStorageWrites, deleteStorageExtras, planStorageChanges, undoStorageWrites, type StoragePlan, type StorageWriteJournal } from './restore-storage'
import { validateArchive, type ValidatedArchive } from './restore-validate'

/**
 * The phases of a restore (16.13.1: split out of one long function, same order, same checks). Each phase only moves
 * forward; what it changed is noted in `progress`, which is exactly what going back must undo, and what must be
 * released in every case is kept in `held`.
 */
export interface RestoreRequest {
  backupId: string
  keepPreviousAsBackup: boolean
  auth: AuthContext
}

interface PreviousState {
  dumpPath: string
  frozen: Omit<FrozenDatabase, 'release'>
  storageRoot: string
}

export interface RestoreProgress {
  previous: PreviousState | null
  journal: StorageWriteJournal
  isDatabaseReplaced: boolean
  adoption: KeyAdoption | null
}

export interface HeldResources {
  archive: ZipArchive | null
  frozen: FrozenDatabase | null
  closure: SiteClosure | null
}

export interface RestoreRun {
  job: JobControl
  record: BackupRecord
  request: RestoreRequest
  limits: ReturnType<typeof readBackupLimits>
  workDir: string
  held: HeldResources
  progress: RestoreProgress
}

/** Download and complete check of the chosen backup, BEFORE anything changes. */
export async function downloadAndValidate(run: RestoreRun): Promise<{ validated: ValidatedArchive, dumpEstimate: number }> {
  const { job, record } = run
  job.log('info', 'startRestore', { name: record.objectName })
  const dumpEstimate = await estimateDumpBytes()
  await assertJobPossible(record.bytes * 2 + dumpEstimate * 3, 'psql')
  await assertSchemaReplaceable()
  job.reweighStep('download', record.bytes / RATES.transfer)
  job.reweighStep('validate', record.bytes / RATES.verify * 3)
  job.reweighStep('dump', dumpEstimate / RATES.dump)
  job.reweighStep('database', (record.manifest.database?.dumpBytes ?? dumpEstimate) / RATES.load)
  job.enterStep('download')
  const path = join(run.workDir, 'restore.zip')
  let received = 0
  await fetchBackupArchive(record.objectName, path, run.limits.uploadMaxBytes + record.bytes, (bytes) => {
    received += bytes
    job.reportFraction(received / Math.max(1, record.bytes))
  })
  job.log('info', 'archiveDownloaded', { name: record.objectName })
  run.held.archive = await openZipArchive(path)
  job.enterStep('validate')
  const current = { appVersion: APP_VERSION, migrations: await listAppliedMigrations(getDatabase()) }
  return { validated: await validateArchive(job, run.held.archive, run.workDir, current), dumpEstimate }
}

/** Closes the site and copies its current state (the temporary backup, published when the admin asked for it). */
export async function copyCurrentSite(run: RestoreRun, dumpEstimate: number): Promise<Capture> {
  const { job, held } = run
  job.enterStep('closing')
  held.closure = await closeSite(job, 'restore', run.limits.restoreMaxMs, async () => {
    await held.frozen?.release()
  })
  const previousDir = join(run.workDir, 'previous')
  await mkdir(previousDir, { recursive: true, mode: 0o700 })
  held.frozen = await freezeForCopy(job, held.closure.deadline)
  const capture = await captureSite(job, { workDir: previousDir, frozen: held.frozen, signal: held.closure.signal, dumpEstimate, steps: { dump: 'dump', files: 'files' } })
  await held.frozen.release()
  run.progress.previous = { dumpPath: capture.dumpPath, frozen: capture.frozen, storageRoot: capture.storageRoot }
  job.log('info', 'temporaryBackupMade')
  if (run.request.keepPreviousAsBackup) {
    const packaged = await packageCapture(job, capture, 'pre_restore', previousDir, { compress: 'compress', verify: 'verify' })
    await publishBackup(job, packaged, 'pre_restore', { upload: 'upload', record: 'record' })
    job.log('info', 'previousKept', { name: packaged.name })
  }
  return capture
}

/** Writes the backup's files that differ from the current ones (each noted in the journal first). */
export async function writeBackupFiles(run: RestoreRun, capture: Capture, validated: ValidatedArchive): Promise<StoragePlan> {
  const { job } = run
  job.enterStep('writeFiles')
  const plan = planStorageChanges(capture.items, validated.storage)
  job.log('info', 'filesPlanned', { write: plan.writes.length, same: plan.unchanged, remove: plan.extras.length })
  let written = 0
  await applyStorageWrites({
    archive: run.held.archive!,
    plan,
    journal: run.progress.journal,
    onFileWritten: () => job.reportFraction(++written / Math.max(1, plan.writes.length)),
    shouldStop: () => job.readCancelReason() !== null,
  })
  return plan
}

/** Replaces the database in one checked transaction, then adopts the keys that read it (another machine's backup). */
export async function replaceDatabase(run: RestoreRun, validated: ValidatedArchive): Promise<void> {
  const { job, request } = run
  job.enterStep('database')
  let loaded = 0
  await loadDatabase({
    dumpPath: validated.dumpPath, migrations: validated.manifest.migrations, tables: validated.manifest.tables,
    keepSession: { id: request.auth.sessionId, tokenVersion: request.auth.account.tokenVersion }, signal: run.held.closure!.signal,
    onBytes: (bytes) => {
      loaded += bytes
      job.reportFraction(loaded / Math.max(1, validated.manifest.database.dumpBytes))
    },
  })
  run.progress.isDatabaseReplaced = true
  job.log('info', 'databaseRestored')
  job.enterStep('checkDatabase')
  await finishRestoredSite()
  await verifyRestoredDatabase(validated.manifest.tables)
  job.log('info', 'databaseChecked')
  if (validated.keys) {
    run.progress.adoption = await adoptBackupKeys(validated.keys)
    job.log('info', 'keysAdopted', describeAdoption(run.progress.adoption))
  }
}

/** Deletes the files the backup does not have and opens the site. */
export async function openRestoredSite(run: RestoreRun, plan: StoragePlan): Promise<void> {
  const { job, record } = run
  job.enterStep('cleanFiles')
  const notDeleted = await deleteStorageExtras(plan.extras)
  if (notDeleted) job.log('warn', 'extrasNotDeleted', { files: notDeleted })
  job.enterStep('opening')
  await run.held.closure!.reopen()
  job.setBackupName(record.objectName)
  job.log('info', 'restoreDone', { name: record.objectName })
}

/** Back to the temporary backup: its database (when the new one was committed), this machine's keys and its files. */
export async function goBack(job: JobControl, progress: RestoreProgress, auth: AuthContext): Promise<void> {
  const { previous } = progress
  if (!previous) return
  job.log('warn', 'goingBack')
  if (progress.adoption) await undoKeyAdoption(progress.adoption)
  if (progress.isDatabaseReplaced) {
    await loadDatabase({
      dumpPath: previous.dumpPath, migrations: previous.frozen.migrations, tables: previous.frozen.tables,
      keepSession: { id: auth.sessionId, tokenVersion: auth.account.tokenVersion }, signal: new AbortController().signal, onBytes: () => {},
    })
    await finishRestoredSite()
    job.log('info', 'databaseBack')
  }
  const failed = await undoStorageWrites(progress.journal, previous.storageRoot)
  job.log(failed ? 'error' : 'info', failed ? 'filesNotBack' : 'filesBack', { files: failed || progress.journal.writes.length })
}
