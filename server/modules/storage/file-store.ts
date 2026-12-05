import { join } from 'node:path'
import { STORAGE } from '#shared/config/storage'
import type { BucketRole, StorageConnection } from '#shared/contracts/infrastructure'
import { listObjects, type StoredObject } from '#server/core/storage/s3-client'
import { describeError, logger } from '#server/core/logging/logger'
import { getStorageConnection } from './storage-config'
import { deleteFromTarget, isLegacyCopyPending, isRoleOnLegacy, listLocalFiles, readFromTarget, readLegacyBucket, resolveLegacyTarget, resolveTarget, writeToTarget } from './storage-targets'

/**
 * The four buckets (assets, profiles, gifts, app) on one S3-compatible server (the bundled one by default) or as
 * four folders of a local directory. Local writes are atomic (temporary file + rename). Since 16.12.0 photos and the
 * site's files are public by address: the app's front proxy (nginx) hands them out straight from the storage's
 * website port, and the app answers what that cannot (the old addresses, a local directory, the storage down).
 * Backups stay private: only the admin's download reaches them, through a one-minute signed address.
 */
export { isLegacyCopyPending, isRoleOnLegacy, selectContentType } from './storage-targets'
export { checkStorage, ensureBuckets, isFileStoreWritable, listActiveRoles, prepareFileStore } from './storage-checks'

/** `connection`: another storage than the one in use (copying to a new storage before switching to it). */
export async function writeStoredFile(role: BucketRole, key: string, data: Buffer, connection?: StorageConnection): Promise<void> {
  await writeToTarget(resolveTarget(role, connection), key, data)
}

/**
 * The file's bytes, or null when it does not exist (or exceeds the limit, which means it was not written by us).
 * While the files of 16 are being copied, one not in its new bucket yet is read from the old one. 16.13.1: reading
 * only reads — the copy is the background task's job (bootstrap/startup.ts), never a side effect of a read.
 */
export async function readStoredFile(role: BucketRole, key: string, maxBytes: number = STORAGE.maxStoredFileBytes, connection?: StorageConnection): Promise<Buffer | null> {
  const data = await readFromTarget(resolveTarget(role, connection), key, maxBytes)
  if (data || connection || isRoleOnLegacy(role) || !isLegacyCopyPending()) return data
  const legacy = resolveLegacyTarget(role)
  return legacy ? await readFromTarget(legacy, key, maxBytes).catch(() => null) : null
}

/** Deleted from its bucket and, on a site upgraded from 16, from the old bucket too (no copy outlives its row). */
export async function deleteStoredFile(role: BucketRole, key: string): Promise<void> {
  await deleteFromTarget(resolveTarget(role), key)
  const legacy = isRoleOnLegacy(role) ? null : resolveLegacyTarget(role)
  if (legacy) {
    await deleteFromTarget(legacy, key).catch((error: unknown) => logger.warn('file not deleted from the bucket of 16', { bucket: role, error: describeError(error) }))
  }
}

/** Every file of a bucket under a prefix (the housekeeping compares them with the database). */
export async function* listStoredFiles(role: BucketRole, prefix = '', connection?: StorageConnection): AsyncGenerator<StoredObject> {
  const target = resolveTarget(role, connection)
  if (target.connection.driver === 'local') {
    const root = join(target.connection.directory, target.bucket)
    for await (const file of listLocalFiles(root, root)) if (file.key.startsWith(prefix)) yield file
    return
  }
  let next: string | null = null
  do {
    const page = await listObjects(target.connection, target.bucket, prefix, next)
    yield* page.objects
    next = page.next
  } while (next)
}

/** The old single bucket of a site upgraded from 16, as a place to list and read (null on any other site). */
export async function* listLegacyFiles(): AsyncGenerator<StoredObject> {
  const bucket = readLegacyBucket()
  if (bucket === null) return
  const connection = getStorageConnection()
  if (connection.driver === 'local') {
    for await (const file of listLocalFiles(connection.directory, connection.directory)) yield file
    return
  }
  let next: string | null = null
  do {
    const page = await listObjects(connection, bucket, '', next)
    yield* page.objects
    next = page.next
  } while (next)
}

/** A file of the old bucket (the copy job): `role` only validates the key's shape. */
export async function readLegacyFile(role: BucketRole, key: string, maxBytes: number = STORAGE.maxStoredFileBytes): Promise<Buffer | null> {
  const legacy = resolveLegacyTarget(role)
  return legacy ? await readFromTarget(legacy, key, maxBytes) : null
}
