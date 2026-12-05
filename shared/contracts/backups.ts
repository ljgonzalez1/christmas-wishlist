import type { BackupCompatibility, BackupKind } from '../domain/backup-archive'
import type { BackupSchedule } from '../domain/backup-schedule'

/** Backups as the admin panel sees them (16.7.0). */
export type BackupJobType = 'backup' | 'restore'
export type BackupJobStatus = 'running' | 'succeeded' | 'failed'
export type BackupLogLevel = 'info' | 'warn' | 'error'

/** One line of a job's log: a dictionary key (backups.log.*) and its values, translated by the page. */
export interface BackupLogLine {
  at: string
  level: BackupLogLevel
  key: string
  params?: Record<string, string | number>
}

export interface BackupJobView {
  id: string
  type: BackupJobType
  status: BackupJobStatus
  /** Who asked: the admin, or the schedule */
  origin: 'admin' | 'schedule'
  startedAt: string
  finishedAt: string | null
  /** One bar for the whole job, 0–100, never going back */
  percent: number
  /** The step running now (backups.steps.*) */
  step: string
  /** While the site is closed: when it opens again at the latest */
  closedUntil: string | null
  /** The backup made (backup) or restored (restore) */
  backupName: string | null
  log: BackupLogLine[]
}

export interface BackupEntry {
  id: string
  name: string
  kind: BackupKind
  appVersion: string
  databaseName: string
  createdAt: string
  bytes: number
  compatibility: BackupCompatibility
  /** Rows and files it holds (from its manifest) */
  rows: number
  files: number
}

export interface BackupOverview {
  backups: BackupEntry[]
  schedule: BackupSchedule
  /** The next automatic backup, local time of the site ("YYYY-MM-DD HH:MM"), or null while off */
  nextAutomatic: string | null
  timeZone: string
  appVersion: string
  /** The running job, or the last one (kept a while so its result can be read) */
  job: BackupJobView | null
  /** Why backups cannot be made here now (a key of backups.blocked.*), or null */
  blocked: string | null
  freezeMaxSeconds: number
  restoreMaxSeconds: number
  uploadMaxBytes: number
}
