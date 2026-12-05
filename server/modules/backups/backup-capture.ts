import { join } from 'node:path'
import { buildDumpEntry } from '#shared/domain/backup-archive'
import { pauseBackground, releaseBackground, waitForBackgroundIdle } from '#server/core/async/background-pause'
import { getDatabase } from '#server/core/database/connection'
import { requireDatabaseConnection } from './backup-config'
import { copyStorageItems, listStorageItems, type StorageItem } from './backup-files'
import { closeBackupGate, openBackupGate, waitForRequestsToDrain, type GatePhase } from './backup-gate'
import type { JobControl } from './backup-job'
import { freezeDatabase, type FrozenDatabase } from './database-freeze'
import { dumpDatabase } from './pg-tools'

/**
 * Closing the site and copying it (16.7.0): the gate closed (every request answered "maintenance"), background
 * work held, the requests already inside allowed to finish, then the database frozen and copied with its files.
 * The closure always has an end: a timer reopens everything at the limit, whatever the job is doing.
 */
const DRAIN_WAIT_MS = 10_000
/** Expected speeds, to weigh the steps of the single progress bar (bytes per second; seconds per file) */
export const RATES = { dump: 40e6, copy: 30e6, perFile: 0.02, compress: 12e6, verify: 90e6, transfer: 35e6, load: 12e6, write: 20e6 } as const

export class JobStoppedError extends Error {}

export interface SiteClosure {
  deadline: number
  signal: AbortSignal
  reopen: () => Promise<void>
}

/** Stops the job when its time is up (or it was asked to stop). */
export function assertJobGoing(job: JobControl): void {
  const reason = job.readCancelReason()
  if (reason) throw new JobStoppedError(reason)
}

/**
 * Closes the site for at most `maxMs`. `reopen` (idempotent) also runs by itself at the limit, after `onTimeout`
 * stopped what was running.
 */
export async function closeSite(job: JobControl, phase: GatePhase, maxMs: number, onTimeout: () => Promise<void>): Promise<SiteClosure> {
  const deadline = Date.now() + maxMs
  const controller = new AbortController()
  let isOpen = false
  const reopen = async (): Promise<void> => {
    if (isOpen) return
    isOpen = true
    clearTimeout(timer)
    openBackupGate(job.id)
    releaseBackground()
    job.setClosedUntil(null)
  }
  const timer = setTimeout(() => {
    job.cancel('timeLimit')
    controller.abort()
    job.log('error', 'timeLimit', { minutes: Math.round(maxMs / 60_000) })
    void onTimeout().catch(() => {}).finally(() => void reopen())
  }, maxMs)
  timer.unref()
  closeBackupGate(phase, job.id, deadline)
  pauseBackground(deadline)
  job.setClosedUntil(deadline)
  job.log('info', phase === 'backup' ? 'siteClosedBackup' : 'siteClosedRestore', { minutes: Math.round(maxMs / 60_000) })
  if (!(await waitForRequestsToDrain(DRAIN_WAIT_MS))) job.log('warn', 'requestsStillRunning')
  if (!(await waitForBackgroundIdle(DRAIN_WAIT_MS))) job.log('warn', 'backgroundStillRunning')
  return { deadline, signal: controller.signal, reopen }
}

/** Freezes the database (until `deadline` at the latest). */
export async function freezeForCopy(job: JobControl, deadline: number): Promise<FrozenDatabase> {
  const frozen = await freezeDatabase(requireDatabaseConnection(), Math.max(1000, deadline - Date.now()))
  const rows = Object.values(frozen.tables).reduce((sum, count) => sum + count, 0)
  job.log('info', 'databaseFrozen', { tables: Object.keys(frozen.tables).length, rows })
  return frozen
}

/** Size of the app's tables (an estimate of the dump, to weigh its step). */
export async function estimateDumpBytes(): Promise<number> {
  const [row] = await getDatabase()<{ bytes: string }[]>`
    SELECT COALESCE(sum(pg_table_size(item.oid)), 0)::text AS bytes
      FROM pg_class item JOIN pg_namespace space ON space.oid = item.relnamespace
     WHERE space.nspname = 'public' AND item.relkind = 'r'`
  return Math.max(1_000_000, Number(row?.bytes ?? 0))
}

export interface Capture {
  createdAt: Date
  frozen: Omit<FrozenDatabase, 'release'>
  dumpPath: string
  dumpEntry: string
  dumpBytes: number
  dumpSha256: string
  storageRoot: string
  items: StorageItem[]
}

/** Copies the frozen database and the files into `workDir` (steps `dump` and `files` of the job). */
export async function captureSite(job: JobControl, options: { workDir: string, frozen: FrozenDatabase, signal: AbortSignal, dumpEstimate: number, steps: { dump: string, files: string } }): Promise<Capture> {
  const createdAt = new Date()
  job.enterStep(options.steps.dump)
  const dumpPath = join(options.workDir, 'database.sql')
  let dumped = 0
  const dump = await dumpDatabase({
    connection: requireDatabaseConnection(), snapshot: options.frozen.snapshot, path: dumpPath, signal: options.signal,
    onBytes: (bytes) => {
      dumped += bytes
      job.reportFraction(Math.min(0.99, dumped / options.dumpEstimate))
    },
  })
  job.log('info', 'databaseCopied', { megabytes: (dump.bytes / 1e6).toFixed(1) })
  assertJobGoing(job)

  job.enterStep(options.steps.files)
  const { items, skipped } = await listStorageItems()
  const total = items.reduce((sum, item) => sum + item.bytes, 0) || 1
  let copiedBytes = 0
  const storageRoot = join(options.workDir, 'storage')
  const { copied, vanished } = await copyStorageItems(items, storageRoot, (bytes) => {
    copiedBytes += bytes
    job.reportFraction(copiedBytes / total)
  }, () => job.readCancelReason() !== null)
  assertJobGoing(job)
  job.log('info', 'filesCopied', { files: copied.length, megabytes: (copied.reduce((sum, item) => sum + item.bytes, 0) / 1e6).toFixed(1) })
  if (skipped > 0) job.log('warn', 'filesSkipped', { files: skipped })
  if (vanished > 0) job.log('warn', 'filesVanished', { files: vanished })
  const { release: _release, ...frozen } = options.frozen
  return { createdAt, frozen, dumpPath, dumpEntry: buildDumpEntry(createdAt), dumpBytes: dump.bytes, dumpSha256: dump.sha256, storageRoot, items: copied }
}
