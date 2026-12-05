import type { BackupEntry, BackupOverview } from '#shared/contracts/backups'
import { APP_VERSION } from '#shared/constants/app'
import { BACKUP_KINDS, judgeBackupCompatibility, parseBackupName, type BackupManifest } from '#shared/domain/backup-archive'
import { findNextSlot } from '#shared/domain/backup-schedule'
import { getDatabase } from '#server/core/database/connection'
import { ConflictError, NotFoundError } from '#server/core/errors/app-errors'
import { getSiteSettings } from '../settings/site-settings-service'
import { readBackupLimits } from './backup-config'
import { findBlockingReason } from './backup-checks'
import { isJobRunning, readJobView } from './backup-job'
import {
  deleteBackupRecord, findBackupRecord, listAppliedMigrations, listBackupRecords, removeMissingBackupRecords, saveBackupRecord, type BackupRecord,
} from './backup-repository'
import { readBackupScheduleSetting } from './backup-schedule-service'
import { deleteBackupArchive, describeBackupLocation, listStoredBackups, measureBackupArchive, readBackupManifest } from './backup-store'

/** The panel's side of the backups (16.7.0): the list, rebuilt from the bucket on demand, and deleting one. */
function mapToEntry(record: BackupRecord, current: { appVersion: string, migrations: { version: string, checksum: string }[] }): BackupEntry {
  const manifest = record.manifest as Partial<BackupManifest>
  const isReadable = manifest && typeof manifest.appVersion === 'string' && Array.isArray(manifest.migrations)
  const files = Object.values(manifest?.storage?.buckets ?? {}).reduce((sum, bucket) => sum + (bucket?.files ?? 0), 0)
  return {
    id: record.id, name: record.objectName, kind: record.kind, appVersion: record.appVersion, databaseName: record.databaseName,
    createdAt: record.createdAt.toISOString(), bytes: record.bytes,
    compatibility: judgeBackupCompatibility(isReadable ? manifest as BackupManifest : null, current),
    rows: Object.values(manifest?.tables ?? {}).reduce((sum, rows) => sum + (Number(rows) || 0), 0), files,
  }
}

export async function getBackupOverview(): Promise<BackupOverview> {
  const database = getDatabase()
  const [records, migrations, { schedule, lastSlot }, settings, blocked] = await Promise.all([
    listBackupRecords(database), listAppliedMigrations(database), readBackupScheduleSetting(), getSiteSettings(), findBlockingReason(),
  ])
  const current = { appVersion: APP_VERSION, migrations }
  const limits = readBackupLimits()
  return {
    backups: records.map(record => mapToEntry(record, current)), schedule, nextAutomatic: findNextSlot(schedule, settings.timeZone, Date.now(), lastSlot),
    timeZone: settings.timeZone, appVersion: APP_VERSION, job: readJobView(), blocked, freezeMaxSeconds: Math.round(limits.freezeMaxMs / 1000), restoreMaxSeconds: Math.round(limits.restoreMaxMs / 1000),
    uploadMaxBytes: limits.uploadMaxBytes,
  }
}

/** Brings the list in line with the bucket: archives added by hand are listed, vanished ones forgotten. */
export async function rescanBackups(): Promise<{ added: number, removed: number }> {
  const database = getDatabase()
  const stored = await listStoredBackups()
  const known = new Set((await listBackupRecords(database)).map(record => record.objectName))
  let added = 0
  for (const object of stored) {
    if (known.has(object.name)) continue
    const parsed = parseBackupName(object.name)
    if (!parsed) continue
    const manifest = await readBackupManifest(object.name)
    const isManifest = typeof manifest === 'object' && manifest !== null && (manifest as BackupManifest).app === 'lista-navidena'
    const kind = isManifest ? (manifest as BackupManifest).kind : null
    await saveBackupRecord(database, {
      objectName: object.name, kind: kind && BACKUP_KINDS.includes(kind) ? kind : 'uploaded',
      appVersion: parsed.appVersion, databaseName: parsed.database, createdAt: parsed.createdAt, bytes: object.bytes, sha256: null,
      location: describeBackupLocation(object.name), manifest: (isManifest ? manifest : {}) as BackupManifest,
    })
    added++
  }
  const removed = await removeMissingBackupRecords(database, stored.map(object => object.name))
  return { added, removed }
}

export async function deleteBackup(id: string): Promise<void> {
  if (isJobRunning()) throw new ConflictError('errors.backupRunning')
  const record = await findBackupRecord(getDatabase(), id)
  if (!record) throw new NotFoundError()
  await deleteBackupArchive(record.objectName)
  await deleteBackupRecord(getDatabase(), record.objectName)
}

export async function findDownloadableBackup(id: string): Promise<{ name: string, bytes: number }> {
  const record = await findBackupRecord(getDatabase(), id)
  const bytes = record ? await measureBackupArchive(record.objectName) : null
  if (!record || bytes === null) throw new NotFoundError()
  return { name: record.objectName, bytes }
}
