import { readdir, readFile, stat, unlink } from 'node:fs/promises'
import { join, relative, sep } from 'node:path'
import type { BucketRole, StorageBuckets, StorageConnection } from '#shared/contracts/infrastructure'
import { getBootstrap } from '#server/core/config/bootstrap-file'
import { writeFileAtomically } from '#server/core/files/atomic-write'
import { deleteObject, getObject, putObject, type StoredObject } from '#server/core/storage/s3-client'
import { isValidFileKey } from './file-keys'
import { getStorageBuckets, getStorageConnection } from './storage-config'

/**
 * Where each bucket's files go (internal to the storage module): the four buckets of the storage in use, the old
 * single bucket of a site upgraded from 16, and the raw reads and writes on them. file-store.ts is the public side.
 */
const CONTENT_TYPES: Record<string, string> = {
  webp: 'image/webp', html: 'text/html; charset=utf-8', log: 'text/plain; charset=utf-8', gz: 'application/gzip', txt: 'text/plain; charset=utf-8',
  png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', ico: 'image/x-icon', woff2: 'font/woff2', json: 'application/json', xml: 'application/xml',
}

export interface Target {
  connection: StorageConnection
  bucket: string
  role: BucketRole
}

/**
 * A site upgraded from 16 keeps its old single bucket ("legacy"): read while its files are being copied into the
 * four buckets, and used INSTEAD of a role's own bucket when that bucket cannot be created (an older storage whose
 * key may not create buckets): then nothing breaks, the role's files simply stay where 16 put them.
 */
export const rolesOnLegacy = new Set<BucketRole>()

export function readLegacyBucket(): string | null {
  return getBootstrap().legacyStorage?.bucket ?? null
}

/** Files of 16 not copied yet: a file missing from its new bucket is looked for in the old one. */
export function isLegacyCopyPending(): boolean {
  const legacy = getBootstrap().legacyStorage
  return !!legacy && legacy.copiedAt === null
}

export function isRoleOnLegacy(role: BucketRole): boolean {
  return rolesOnLegacy.has(role) && readLegacyBucket() !== null
}

export function resolveLegacyTarget(role: BucketRole): Target | null {
  const bucket = readLegacyBucket()
  return bucket === null ? null : { connection: getStorageConnection(), bucket, role }
}

export function resolveTarget(role: BucketRole, connection?: StorageConnection, buckets?: StorageBuckets): Target {
  if (!connection && !buckets && isRoleOnLegacy(role)) {
    const legacy = resolveLegacyTarget(role)
    if (legacy) return legacy
  }
  return { connection: connection ?? getStorageConnection(), bucket: (buckets ?? getStorageBuckets())[role], role }
}

function assertKey(target: Target, key: string): string {
  if (!isValidFileKey(target.role, key)) throw new Error(`Invalid file key for ${target.role}`)
  return key
}

function resolveLocalPath(target: Target, key: string): string {
  return join(target.connection.directory, target.bucket, assertKey(target, key))
}

export function selectContentType(key: string): string {
  return CONTENT_TYPES[key.split('.').pop() ?? ''] ?? 'application/octet-stream'
}

async function readLocalFile(path: string, maxBytes: number): Promise<Buffer | null> {
  try {
    const info = await stat(path)
    if (!info.isFile() || info.size > maxBytes) return null
    return await readFile(path)
  }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw error
  }
}

export async function writeToTarget(target: Target, key: string, data: Buffer): Promise<void> {
  if (target.connection.driver === 'local') await writeFileAtomically(resolveLocalPath(target, key), data, 0o640)
  else await putObject(target.connection, target.bucket, assertKey(target, key), data, selectContentType(key))
}

export async function readFromTarget(target: Target, key: string, maxBytes: number): Promise<Buffer | null> {
  if (target.connection.driver === 'local') return await readLocalFile(resolveLocalPath(target, key), maxBytes)
  return await getObject(target.connection, target.bucket, assertKey(target, key), maxBytes)
}

export async function deleteFromTarget(target: Target, key: string): Promise<void> {
  if (target.connection.driver === 's3') return await deleteObject(target.connection, target.bucket, assertKey(target, key))
  try {
    await unlink(resolveLocalPath(target, key))
  }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
  }
}

export async function* listLocalFiles(root: string, directory: string): AsyncGenerator<StoredObject> {
  let names: string[]
  try {
    names = await readdir(directory)
  }
  catch {
    return
  }
  for (const name of names) {
    const path = join(directory, name)
    const info = await stat(path).catch(() => null)
    if (info?.isDirectory()) yield* listLocalFiles(root, path)
    else if (info?.isFile() && !name.endsWith('.tmp')) yield { key: relative(root, path).split(sep).join('/'), bytes: info.size, modifiedAt: info.mtime }
  }
}
