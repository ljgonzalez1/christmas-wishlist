import { rm } from 'node:fs/promises'
import type { BackupJobView } from '#shared/contracts/backups'
import { getDatabase } from '#server/core/database/connection'
import { ConflictError, NotFoundError } from '#server/core/errors/app-errors'
import { warnOnFailure } from '#server/core/logging/failure-notes'
import { prepareJobDirectory, readBackupLimits } from './backup-config'
import { describeJobFailure } from './backup-failures'
import { readJobView, startJob, type JobControl } from './backup-job'
import { findBackupRecord, type BackupRecord } from './backup-repository'
import { copyCurrentSite, downloadAndValidate, goBack, openRestoredSite, replaceDatabase, writeBackupFiles, type HeldResources, type RestoreProgress, type RestoreRequest } from './restore-phases'
import { createWriteJournal } from './restore-storage'

export type { RestoreRequest } from './restore-phases'

/**
 * A restore (16.7.0): the chosen backup is downloaded and checked completely BEFORE anything changes (same version,
 * same migrations, every byte); then the site closes, the current state is copied (the temporary backup, kept in
 * the list when the admin asked for it), the files that differ are written, and the database is replaced in one
 * transaction that checks itself. If anything fails, everything goes back to that temporary backup. The site
 * opens again in every case, at the latest at the restore's time limit. The phases live in restore-phases.ts.
 */
const RESTORE_STEPS = ['download', 'validate', 'closing', 'dump', 'files', 'compress', 'verify', 'upload', 'record', 'writeFiles', 'database', 'checkDatabase', 'cleanFiles', 'opening'] as const
type RestoreStep = typeof RESTORE_STEPS[number]

/** Steps that take an instant, and steps that only exist when the current state is kept as a backup */
const QUICK_STEPS: ReadonlySet<RestoreStep> = new Set(['closing', 'opening', 'checkDatabase'])
const KEPT_COPY_STEPS: ReadonlySet<RestoreStep> = new Set(['compress', 'verify', 'upload', 'record'])

/** The progress bar's starting weight of a step (the long ones are weighed again once the sizes are known). */
export function weighRestoreStep(step: RestoreStep, keepPreviousAsBackup: boolean): number {
  if (QUICK_STEPS.has(step)) return 1
  if (KEPT_COPY_STEPS.has(step) && !keepPreviousAsBackup) return 0
  return 5
}

async function runRestore(job: JobControl, record: BackupRecord, request: RestoreRequest): Promise<void> {
  // 16.13.1: even the preparation (work folder, limits) is inside the try, so a failure there ends the job as failed
  let workDir: string | null = null
  const held: HeldResources = { archive: null, frozen: null, closure: null }
  const progress: RestoreProgress = { previous: null, journal: createWriteJournal(), isDatabaseReplaced: false, adoption: null }
  try {
    workDir = await prepareJobDirectory(job.id)
    const run = { job, record, request, limits: readBackupLimits(), workDir, held, progress }
    const { validated, dumpEstimate } = await downloadAndValidate(run)
    const capture = await copyCurrentSite(run, dumpEstimate)
    const plan = await writeBackupFiles(run, capture, validated)
    await replaceDatabase(run, validated)
    await openRestoredSite(run, plan)
    job.finish('succeeded')
  }
  catch (error) {
    const failure = describeJobFailure(error)
    job.log('error', failure.key, failure.params)
    await held.frozen?.release().catch(warnOnFailure('restore: the database copy lock was not released'))
    await goBack(job, progress, request.auth).catch((reason: unknown) => {
      job.log('error', 'goingBackFailed', { detail: String((reason as Error)?.message ?? reason).slice(0, 300) })
    })
    job.log('error', 'restoreAbandoned')
    job.finish('failed')
  }
  finally {
    await held.frozen?.release().catch(warnOnFailure('restore: the database copy lock was not released'))
    await held.closure?.reopen().catch(warnOnFailure('restore: the site did not reopen at the end'))
    await held.archive?.close().catch(warnOnFailure('restore: the downloaded archive was not closed'))
    if (workDir) await rm(workDir, { recursive: true, force: true }).catch(warnOnFailure('restore work folder not removed'))
  }
}

/** Starts a restore in the background. @throws NotFoundError (no such backup), ConflictError (a job runs) */
export async function startRestore(request: RestoreRequest): Promise<BackupJobView> {
  const record = await findBackupRecord(getDatabase(), request.backupId)
  if (!record) throw new NotFoundError()
  const job = startJob('restore', 'admin', RESTORE_STEPS.map(id => ({ id, weight: weighRestoreStep(id, request.keepPreviousAsBackup) })))
  if (!job) throw new ConflictError('errors.backupRunning')
  void runRestore(job, record, request).catch(warnOnFailure('restore: unexpected failure after the job ended'))
  return readJobView()!
}
