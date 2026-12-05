import type { BackupKind, BackupManifest } from '#shared/domain/backup-archive'
import { convertToJsonValue, type QueryRunner } from '#server/core/database/connection'

/** The backups table (16.7.0): what the panel lists. The bucket is the reference; this is its index. */
export interface BackupRecord {
  id: string
  objectName: string
  kind: BackupKind
  appVersion: string
  databaseName: string
  createdAt: Date
  bytes: number
  sha256: string | null
  location: string
  manifest: BackupManifest
}

export type NewBackupRecord = Omit<BackupRecord, 'id'>

export async function listBackupRecords(runner: QueryRunner): Promise<BackupRecord[]> {
  return await runner<BackupRecord[]>`
    SELECT id, object_name, kind, app_version, database_name, created_at, bytes, sha256, location, manifest
      FROM backups ORDER BY created_at DESC, object_name DESC LIMIT 1000`
}

export async function findBackupRecord(runner: QueryRunner, id: string): Promise<BackupRecord | null> {
  const [row] = await runner<BackupRecord[]>`
    SELECT id, object_name, kind, app_version, database_name, created_at, bytes, sha256, location, manifest FROM backups WHERE id = ${id}`
  return row ?? null
}

/** Adds a backup to the list (or refreshes it, when its object was already listed). */
export async function saveBackupRecord(runner: QueryRunner, record: NewBackupRecord): Promise<string> {
  const [row] = await runner<{ id: string }[]>`
    INSERT INTO backups (object_name, kind, app_version, database_name, created_at, bytes, sha256, location, manifest)
    VALUES (${record.objectName}, ${record.kind}, ${record.appVersion}, ${record.databaseName}, ${record.createdAt}, ${record.bytes}, ${record.sha256},
            ${record.location}, ${runner.json(convertToJsonValue(record.manifest))})
    ON CONFLICT (object_name) DO UPDATE SET bytes = EXCLUDED.bytes, sha256 = COALESCE(EXCLUDED.sha256, backups.sha256), location = EXCLUDED.location,
      manifest = EXCLUDED.manifest
    RETURNING id`
  return row!.id
}

export async function deleteBackupRecord(runner: QueryRunner, objectName: string): Promise<void> {
  await runner`DELETE FROM backups WHERE object_name = ${objectName}`
}

/** Forgets the listed backups whose object is no longer in the bucket. @returns how many */
export async function removeMissingBackupRecords(runner: QueryRunner, presentNames: string[]): Promise<number> {
  const rows = await runner`DELETE FROM backups WHERE NOT (object_name = ANY(${presentNames}::text[])) RETURNING id`
  return rows.length
}

/** Applied migrations, as the database records them (what a backup must match to be restored here). */
export async function listAppliedMigrations(runner: QueryRunner): Promise<{ version: string, checksum: string }[]> {
  return await runner<{ version: string, checksum: string }[]>`SELECT version, checksum FROM schema_migrations ORDER BY version`
}
