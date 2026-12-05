import { createReadStream } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { STORAGE } from '#shared/config/storage'
import type { BucketRole } from '#shared/contracts/infrastructure'
import {
  isDumpEntry, judgeBackupCompatibility, KEYS_ENTRY, MANIFEST_ENTRY, parseStorageEntry, type BackupManifest, type BackupMigration,
} from '#shared/domain/backup-archive'
import type { ZipArchive } from '#server/core/archive/zip-reader'
import type { ZipEntry } from '#server/core/archive/zip-format'
import { isValidFileKey } from '../storage/file-keys'
import { assertJobGoing } from './backup-capture'
import { RestoreRefusedError } from './backup-failures'
import type { JobControl } from './backup-job'
import { createDumpGuard } from './dump-guard'
import { parseBackupKeys, type BackupKeys } from './backup-keys'

/**
 * Everything checked before a restore changes anything (16.7.0): the archive's every entry (CRC and size), its
 * manifest, that it was made by THIS version with THESE migrations (the manifest AND the dump itself), that it
 * only holds files the app can have, and that the dump is exactly the one the manifest describes.
 */
const MAX_MANIFEST_BYTES = 4 * 1024 * 1024
const TABLE_NAME = /^[a-z_][a-z0-9_]{0,62}$/

export interface StorageEntry {
  entry: ZipEntry
  role: BucketRole
  key: string
}

export interface ValidatedArchive {
  manifest: BackupManifest
  dumpPath: string
  storage: StorageEntry[]
  /** 16.9.0: the keys that read its data (null in a backup that has none) */
  keys: BackupKeys | null
}

const MAX_KEYS_BYTES = 64 * 1024

/** The keys entry, exactly as its manifest describes it (16.9.0). */
async function readKeysEntry(archive: ZipArchive, entry: ZipEntry, manifest: BackupManifest): Promise<BackupKeys> {
  const content = await archive.readEntry(entry, MAX_KEYS_BYTES)
  const keys = manifest.keys?.entry === entry.name && createHash('sha256').update(content).digest('hex') === manifest.keys.sha256 ? parseBackupKeys(content) : null
  if (!keys) throw new RestoreRefusedError('refusedContents', { entry: entry.name })
  return keys
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** The manifest, read and shaped (anything unexpected refuses the archive). */
export async function readArchiveManifest(archive: ZipArchive): Promise<BackupManifest> {
  const entry = archive.entries.find(candidate => candidate.name === MANIFEST_ENTRY)
  if (!entry) throw new RestoreRefusedError('refusedNoManifest')
  let manifest: BackupManifest
  try {
    manifest = JSON.parse((await archive.readEntry(entry, MAX_MANIFEST_BYTES)).toString('utf8')) as BackupManifest
  }
  catch {
    throw new RestoreRefusedError('refusedNoManifest')
  }
  const isShaped = manifest?.app === 'lista-navidena' && typeof manifest.appVersion === 'string' && Array.isArray(manifest.migrations)
    && typeof manifest.database?.dumpEntry === 'string' && typeof manifest.tables === 'object' && manifest.tables !== null
    && Object.entries(manifest.tables).every(([name, rows]) => TABLE_NAME.test(name) && Number.isSafeInteger(rows) && rows >= 0)
    && manifest.migrations.every(entry => /^[0-9a-z_]{1,80}$/.test(entry?.version ?? '') && /^[0-9a-f]{64}$/.test(entry?.checksum ?? ''))
  if (!isShaped) throw new RestoreRefusedError('refusedNoManifest')
  return manifest
}

/** Same version and same migrations, or the restore is refused (the reason names the case). */
export function assertCompatible(manifest: BackupManifest, current: { appVersion: string, migrations: BackupMigration[] }): void {
  const verdict = judgeBackupCompatibility(manifest, current)
  if (verdict !== 'compatible') throw new RestoreRefusedError(`refused${capitalize(verdict)}`, { backup: String(manifest.appVersion), current: current.appVersion })
}

async function hashFile(path: string): Promise<string> {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(path)) hash.update(chunk as Buffer)
  return hash.digest('hex')
}

/** Checks the whole archive and extracts its dump to `workDir`. */
export async function validateArchive(job: JobControl, archive: ZipArchive, workDir: string, current: { appVersion: string, migrations: BackupMigration[] }): Promise<ValidatedArchive> {
  const manifest = await readArchiveManifest(archive)
  assertCompatible(manifest, current)
  const storage: StorageEntry[] = []
  let dumpEntry: ZipEntry | null = null
  let keys: BackupKeys | null = null
  for (const entry of archive.entries) {
    if (entry.name === MANIFEST_ENTRY) continue
    if (entry.name === KEYS_ENTRY && !keys) {
      keys = await readKeysEntry(archive, entry, manifest)
      continue
    }
    if (isDumpEntry(entry.name) && entry.name === manifest.database.dumpEntry && !dumpEntry) {
      dumpEntry = entry
      continue
    }
    const parsed = parseStorageEntry(entry.name)
    if (!parsed || !isValidFileKey(parsed.role, parsed.key) || entry.size > STORAGE.maxStoredFileBytes) throw new RestoreRefusedError('refusedContents', { entry: entry.name.slice(0, 120) })
    storage.push({ entry, ...parsed })
  }
  if (!dumpEntry) throw new RestoreRefusedError('refusedNoDump')
  if (manifest.keys && !keys) throw new RestoreRefusedError('refusedContents', { entry: KEYS_ENTRY })
  const buckets = manifest.storage?.buckets ?? {}
  if (storage.length !== Object.values(buckets).reduce((sum, bucket) => sum + bucket.files, 0)) throw new RestoreRefusedError('refusedContents', { entry: 'storage' })
  for (const [role, expected] of Object.entries(buckets)) {
    const found = storage.filter(item => item.role === role)
    if (found.length !== expected.files || found.reduce((sum, item) => sum + item.entry.size, 0) !== expected.bytes) throw new RestoreRefusedError('refusedContents', { entry: role })
  }

  const total = archive.entries.reduce((sum, entry) => sum + entry.size, 0) || 1
  let checked = 0
  const dumpPath = join(workDir, 'restore.sql')
  await archive.extractEntry(dumpEntry, dumpPath, (bytes) => {
    checked += bytes
    job.reportFraction(checked / total)
  })
  if (dumpEntry.size !== manifest.database.dumpBytes || await hashFile(dumpPath) !== manifest.database.dumpSha256) throw new RestoreRefusedError('refusedDumpChanged')
  // What the dump really holds, never only what its manifest says
  const guard = createDumpGuard('check')
  for await (const _chunk of createReadStream(dumpPath).pipe(guard.stream)) {
    // only read: the guard collects the migrations and refuses any psql command
  }
  assertCompatible({ ...manifest, migrations: guard.readMigrations() }, current)
  for (const item of storage) {
    assertJobGoing(job)
    for await (const chunk of await archive.openEntry(item.entry)) {
      checked += (chunk as Buffer).length
      job.reportFraction(Math.min(1, checked / total))
    }
  }
  job.log('info', 'archiveChecked', { files: storage.length, megabytes: (total / 1e6).toFixed(1) })
  return { manifest, dumpPath, storage, keys }
}
