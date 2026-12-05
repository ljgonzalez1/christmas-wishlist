import { rm } from 'node:fs/promises'
import type { BackupJobView } from '#shared/contracts/backups'
import type { BackupKind } from '#shared/domain/backup-archive'
import { ConflictError } from '#server/core/errors/app-errors'
import { warnOnFailure } from '#server/core/logging/failure-notes'
import { prepareJobDirectory, readBackupLimits } from './backup-config'
import { assertJobGoing, captureSite, closeSite, estimateDumpBytes, freezeForCopy, RATES } from './backup-capture'
import { assertJobPossible } from './backup-checks'
import { listStorageItems } from './backup-files'
import { readJobView, startJob, type JobControl } from './backup-job'
import { describeJobFailure } from './backup-failures'
import { packageCapture, publishBackup } from './backup-package'
import type { FrozenDatabase } from './database-freeze'

/**
 * A backup (16.7.0), manual at any time or automatic. The site is closed (maintenance, at most the freeze limit,
 * 5 minutes by default) only while the database and the files are copied; the archive is then written, checked
 * and saved with the site open again. Any failure or the time limit simply abandons the backup: the site always
 * opens again and nothing half-made is kept.
 */
const BACKUP_STEPS = ['checks', 'closing', 'dump', 'files', 'opening', 'compress', 'verify', 'upload', 'record'] as const

async function runBackup(job: JobControl, kind: BackupKind): Promise<void> {
  // 16.13.1: the work folder is made inside the try, so a failure there ends the job as failed (never a stuck job)
  let workDir: string | null = null
  let frozen: FrozenDatabase | null = null
  let reopen: () => Promise<void> = async () => {}
  try {
    workDir = await prepareJobDirectory(job.id)
    job.enterStep('checks')
    job.log('info', kind === 'automatic' ? 'startAutomatic' : 'startManual')
    const [dumpEstimate, listing] = await Promise.all([estimateDumpBytes(), listStorageItems()])
    const storageBytes = listing.items.reduce((sum, item) => sum + item.bytes, 0)
    await assertJobPossible(dumpEstimate * 3 + storageBytes * 2, 'pg_dump')
    job.reweighStep('dump', dumpEstimate / RATES.dump)
    job.reweighStep('files', storageBytes / RATES.copy + listing.items.length * RATES.perFile)
    job.reweighStep('compress', (dumpEstimate + storageBytes) / RATES.compress)
    job.reweighStep('verify', (dumpEstimate / 5 + storageBytes) / RATES.verify)
    job.reweighStep('upload', (dumpEstimate / 5 + storageBytes) / RATES.transfer)

    job.enterStep('closing')
    const { freezeMaxMs } = readBackupLimits()
    const closure = await closeSite(job, 'backup', freezeMaxMs, async () => {
      await frozen?.release()
    })
    reopen = closure.reopen
    frozen = await freezeForCopy(job, closure.deadline)
    assertJobGoing(job)
    const capture = await captureSite(job, { workDir, frozen, signal: closure.signal, dumpEstimate, steps: { dump: 'dump', files: 'files' } })

    job.enterStep('opening')
    await frozen.release()
    await reopen()
    job.log('info', 'siteOpened')

    const packaged = await packageCapture(job, capture, kind, workDir, { compress: 'compress', verify: 'verify' })
    await publishBackup(job, packaged, kind, { upload: 'upload', record: 'record' })
    job.log('info', 'backupDone', { name: packaged.name })
    job.finish('succeeded')
  }
  catch (error) {
    const failure = describeJobFailure(error)
    job.log('error', failure.key, failure.params)
    job.log('error', 'backupAbandoned')
    job.finish('failed')
  }
  finally {
    await frozen?.release().catch(warnOnFailure('backup: the database copy lock was not released'))
    await reopen().catch(warnOnFailure('backup: the site did not reopen at the end'))
    if (workDir) await rm(workDir, { recursive: true, force: true }).catch(warnOnFailure('backup work folder not removed'))
  }
}

/** Starts a backup in the background. @throws ConflictError while another backup or restore runs */
export function startBackup(kind: Extract<BackupKind, 'manual' | 'automatic'>): BackupJobView {
  const job = startJob('backup', kind === 'manual' ? 'admin' : 'schedule', BACKUP_STEPS.map(id => ({ id, weight: id === 'checks' || id === 'closing' || id === 'opening' || id === 'record' ? 1 : 5 })))
  if (!job) throw new ConflictError('errors.backupRunning')
  void runBackup(job, kind).catch(warnOnFailure('backup: unexpected failure after the job ended'))
  return readJobView()!
}
