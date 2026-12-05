import { copyFile, mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { createReadStream } from 'node:fs'
import { join } from 'node:path'
import type { BackupManifest } from '#shared/domain/backup-archive'
import { parseBackupName } from '#shared/domain/backup-archive'
import { createBucket, deleteObject, getObject, hasBucket, listObjects, putObject } from '#server/core/storage/s3-client'
import { downloadS3Object, headS3Object, readS3ObjectInRanges, uploadFileToS3 } from '#server/core/storage/s3-transfer'
import { getStorageBuckets, getStorageConnection } from '../storage/storage-config'
import { resolveBackupsBucket } from './backup-config'

/**
 * The backups' own bucket ("bak" by default, 16.7.0), on the same storage as the app's four buckets (an S3 bucket,
 * or a folder with the local driver). Each backup is "<name>.zip" plus "<name>.zip.json", a copy of its manifest
 * the panel reads without opening the archive. Created when the first backup is saved; never part of a backup.
 */
const MANIFEST_SUFFIX = '.json'
const MAX_MANIFEST_BYTES = 4 * 1024 * 1024

export class BackupStoreError extends Error {}

export interface StoredBackup {
  name: string
  bytes: number
  modifiedAt: Date
}

function readLocalDirectory(): string {
  return join(getStorageConnection().directory, resolveBackupsBucket())
}

/** The bucket's name must not be one of the app's four (it would be copied into its own backups). */
export function assertBackupsBucketSeparate(): void {
  const bucket = resolveBackupsBucket()
  if (Object.values(getStorageBuckets()).includes(bucket)) throw new BackupStoreError(`The backups' bucket "${bucket}" is also one of the app's buckets`)
}

/** Where the backups live, as recorded in the list (no key, no password). */
export function describeBackupLocation(name: string): string {
  const connection = getStorageConnection()
  const bucket = resolveBackupsBucket()
  if (connection.driver === 'local') return `file://${join(readLocalDirectory(), name)}`
  return `${connection.endpoint.replace(/\/+$/, '')}/${bucket}/${name}`
}

export async function ensureBackupsBucket(): Promise<void> {
  assertBackupsBucketSeparate()
  const connection = getStorageConnection()
  if (connection.driver === 'local') {
    await mkdir(readLocalDirectory(), { recursive: true, mode: 0o700 })
    return
  }
  const bucket = resolveBackupsBucket()
  if (!(await hasBucket(connection, bucket))) await createBucket(connection, bucket)
}

/** Saves a finished archive and its manifest copy (the archive first: a manifest never points at nothing). */
export async function saveBackupArchive(name: string, path: string, manifest: BackupManifest, onProgress?: (bytes: number) => void): Promise<void> {
  const connection = getStorageConnection()
  const manifestBytes = Buffer.from(JSON.stringify(manifest, null, 2))
  if (connection.driver === 'local') {
    const target = join(readLocalDirectory(), name)
    const temporary = `${target}.partial`
    await copyFile(path, temporary)
    await rename(temporary, target)
    onProgress?.((await stat(target)).size)
    const manifestTemporary = `${target}${MANIFEST_SUFFIX}.partial`
    await writeFile(manifestTemporary, manifestBytes, { mode: 0o600 })
    await rename(manifestTemporary, `${target}${MANIFEST_SUFFIX}`)
    return
  }
  const bucket = resolveBackupsBucket()
  await uploadFileToS3(connection, bucket, name, path, 'application/zip', onProgress)
  await putObject(connection, bucket, `${name}${MANIFEST_SUFFIX}`, manifestBytes, 'application/json')
}

/** Size of a saved archive (null when it is not there). */
export async function measureBackupArchive(name: string): Promise<number | null> {
  const connection = getStorageConnection()
  if (connection.driver === 'local') return await stat(join(readLocalDirectory(), name)).then(info => info.size, () => null)
  return (await headS3Object(connection, resolveBackupsBucket(), name))?.bytes ?? null
}

export async function readBackupManifest(name: string): Promise<unknown> {
  const connection = getStorageConnection()
  const data = connection.driver === 'local'
    ? await readFile(join(readLocalDirectory(), `${name}${MANIFEST_SUFFIX}`)).catch(() => null)
    : await getObject(connection, resolveBackupsBucket(), `${name}${MANIFEST_SUFFIX}`, MAX_MANIFEST_BYTES)
  if (!data || data.length > MAX_MANIFEST_BYTES) return null
  try {
    return JSON.parse(data.toString('utf8')) as unknown
  }
  catch {
    return null
  }
}

/** Every archive in the bucket named like a backup. */
export async function listStoredBackups(): Promise<StoredBackup[]> {
  const connection = getStorageConnection()
  const found: StoredBackup[] = []
  if (connection.driver === 'local') {
    for (const name of await readdir(readLocalDirectory()).catch(() => [] as string[])) {
      if (!parseBackupName(name)) continue
      const info = await stat(join(readLocalDirectory(), name)).catch(() => null)
      if (info?.isFile()) found.push({ name, bytes: info.size, modifiedAt: info.mtime })
    }
    return found
  }
  const bucket = resolveBackupsBucket()
  if (!(await hasBucket(connection, bucket))) return found
  let next: string | null = null
  do {
    const page = await listObjects(connection, bucket, '', next)
    for (const object of page.objects) if (parseBackupName(object.key)) found.push({ name: object.key, bytes: object.bytes, modifiedAt: object.modifiedAt })
    next = page.next
  } while (next)
  return found
}

/** Copies a saved archive to a local file (for a restore). */
export async function fetchBackupArchive(name: string, path: string, maxBytes: number, onProgress?: (bytes: number) => void): Promise<number> {
  const connection = getStorageConnection()
  if (connection.driver === 's3') return await downloadS3Object(connection, resolveBackupsBucket(), name, path, maxBytes, onProgress)
  const source = join(readLocalDirectory(), name)
  const { size } = await stat(source)
  if (size > maxBytes) throw new BackupStoreError('Backup larger than allowed')
  await copyFile(source, path)
  onProgress?.(size)
  return size
}

/** The archive's bytes, chunk by chunk (the admin's download). */
export async function* streamBackupArchive(name: string, bytes: number): AsyncGenerator<Buffer> {
  const connection = getStorageConnection()
  if (connection.driver === 's3') {
    yield* readS3ObjectInRanges(connection, resolveBackupsBucket(), name, bytes)
    return
  }
  for await (const chunk of createReadStream(join(readLocalDirectory(), name))) yield chunk as Buffer
}

export async function deleteBackupArchive(name: string): Promise<void> {
  const connection = getStorageConnection()
  if (connection.driver === 'local') {
    await rm(join(readLocalDirectory(), name), { force: true })
    await rm(join(readLocalDirectory(), `${name}${MANIFEST_SUFFIX}`), { force: true })
    return
  }
  await deleteObject(connection, resolveBackupsBucket(), name)
  await deleteObject(connection, resolveBackupsBucket(), `${name}${MANIFEST_SUFFIX}`)
}
