import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { join } from 'node:path'
import { APP_VERSION } from '#shared/constants/app'
import { BACKUP_FORMAT, buildBackupName, KEYS_ENTRY, MANIFEST_ENTRY, type BackupKind, type BackupManifest } from '#shared/domain/backup-archive'
import { createZipWriter } from '#server/core/archive/zip-writer'
import { openZipArchive } from '#server/core/archive/zip-reader'
import { getDatabase } from '#server/core/database/connection'
import { buildStorageEntryName, resolveItemPath } from './backup-files'
import { collectBackupKeys, serializeBackupKeys } from './backup-keys'
import { assertJobGoing, type Capture } from './backup-capture'
import type { JobControl } from './backup-job'
import { saveBackupRecord } from './backup-repository'
import { deleteBackupArchive, describeBackupLocation, ensureBackupsBucket, measureBackupArchive, saveBackupArchive } from './backup-store'

/**
 * A captured site made into a backup (16.7.0; 16.9.0: with the keys): the manifest, the ZIP (deflate 9), a full read-back of the ZIP
 * (every entry inflated and its CRC checked, the archive hashed), the upload to the backups' bucket (its size read
 * back) and its line in the list. A backup that fails any check is simply not saved.
 */
export interface PackagedBackup {
  name: string
  path: string
  bytes: number
  sha256: string
  manifest: BackupManifest
}

export function buildManifest(capture: Capture, kind: BackupKind, keysSha256: string): BackupManifest {
  const buckets: Record<string, { files: number, bytes: number }> = {}
  for (const item of capture.items) {
    const bucket = buckets[item.role] ??= { files: 0, bytes: 0 }
    bucket.files++
    bucket.bytes += item.bytes
  }
  return {
    format: BACKUP_FORMAT, app: 'lista-navidena', appVersion: APP_VERSION, createdAt: capture.createdAt.toISOString(), kind,
    database: { name: capture.frozen.databaseName, serverVersion: capture.frozen.serverVersion, dumpEntry: capture.dumpEntry, dumpBytes: capture.dumpBytes, dumpSha256: capture.dumpSha256 },
    migrations: capture.frozen.migrations, tables: capture.frozen.tables, storage: { buckets }, installation: capture.frozen.installation,
    keys: { entry: KEYS_ENTRY, sha256: keysSha256 },
  }
}

async function hashFile(path: string, onBytes: (bytes: number) => void): Promise<string> {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(path)) {
    hash.update(chunk as Buffer)
    onBytes((chunk as Buffer).length)
  }
  return hash.digest('hex')
}

/** Writes and checks the ZIP (steps `compress` and `verify`). */
export async function packageCapture(job: JobControl, capture: Capture, kind: BackupKind, workDir: string, steps: { compress: string, verify: string }): Promise<PackagedBackup> {
  const keys = serializeBackupKeys(await collectBackupKeys())
  const manifest = buildManifest(capture, kind, keys.sha256)
  const name = buildBackupName(capture.frozen.databaseName, APP_VERSION, capture.createdAt)
  const path = join(workDir, name)
  job.enterStep(steps.compress)
  const total = capture.dumpBytes + capture.items.reduce((sum, item) => sum + item.bytes, 0) || 1
  let done = 0
  const advance = (bytes: number): void => {
    done += bytes
    job.reportFraction(done / total)
  }
  const writer = await createZipWriter(path)
  try {
    await writer.addBuffer(MANIFEST_ENTRY, Buffer.from(JSON.stringify(manifest, null, 2)), capture.createdAt)
    await writer.addBuffer(KEYS_ENTRY, keys.content, capture.createdAt)
    await writer.addFile(capture.dumpEntry, capture.dumpPath, advance)
    for (const item of capture.items) {
      assertJobGoing(job)
      await writer.addFile(buildStorageEntryName(item), resolveItemPath(capture.storageRoot, item.role, item.key), advance)
    }
    const written = await writer.finish()
    job.log('info', 'archiveWritten', { megabytes: (written.bytes / 1e6).toFixed(1), entries: written.entries })
    job.reweighStep(steps.verify, written.bytes * 2)
  }
  catch (error) {
    await writer.abort()
    throw error
  }

  job.enterStep(steps.verify)
  const archive = await openZipArchive(path)
  let checked = 0
  const checkTotal = archive.bytes * 2
  try {
    for (const entry of archive.entries) {
      for await (const chunk of await archive.openEntry(entry)) {
        checked += (chunk as Buffer).length * (entry.compressedSize / Math.max(1, entry.size))
        job.reportFraction(Math.min(0.5, checked / checkTotal))
      }
    }
    const expected = 3 + capture.items.length
    if (archive.entries.length !== expected) throw new Error(`The archive has ${archive.entries.length} entries instead of ${expected}`)
  }
  finally {
    await archive.close()
  }
  const sha256 = await hashFile(path, (bytes) => {
    checked += bytes
    job.reportFraction(Math.min(1, checked / checkTotal))
  })
  job.log('info', 'archiveVerified')
  return { name, path, bytes: archive.bytes, sha256, manifest }
}

/** Uploads the backup and lists it (steps `upload` and `record`). */
export async function publishBackup(job: JobControl, packaged: PackagedBackup, kind: BackupKind, steps: { upload: string, record: string }): Promise<void> {
  job.enterStep(steps.upload)
  await ensureBackupsBucket()
  if ((await measureBackupArchive(packaged.name)) !== null) throw new Error(`A backup named ${packaged.name} already exists`)
  try {
    let sent = 0
    await saveBackupArchive(packaged.name, packaged.path, packaged.manifest, (bytes) => {
      sent += bytes
      job.reportFraction(sent / packaged.bytes)
    })
    const stored = await measureBackupArchive(packaged.name)
    if (stored !== packaged.bytes) throw new Error(`The saved backup has ${stored ?? 0} bytes instead of ${packaged.bytes}`)
    job.log('info', 'archiveSaved', { name: packaged.name })
    assertJobGoing(job)

    job.enterStep(steps.record)
    await saveBackupRecord(getDatabase(), {
      objectName: packaged.name, kind, appVersion: packaged.manifest.appVersion, databaseName: packaged.manifest.database.name,
      createdAt: new Date(packaged.manifest.createdAt), bytes: packaged.bytes, sha256: packaged.sha256, location: describeBackupLocation(packaged.name),
      manifest: packaged.manifest,
    })
  }
  catch (error) {
    // Not completed: nothing half-saved is left in the bucket
    await deleteBackupArchive(packaged.name).catch(() => {})
    throw error
  }
  job.setBackupName(packaged.name)
}
