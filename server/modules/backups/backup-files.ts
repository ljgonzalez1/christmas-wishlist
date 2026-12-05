import { mkdir, writeFile } from 'node:fs/promises'
import { crc32 } from 'node:zlib'
import { dirname, resolve, sep } from 'node:path'
import { STORAGE } from '#shared/config/storage'
import type { BucketRole } from '#shared/contracts/infrastructure'
import { BACKUP_BUCKET_ROLES } from '#shared/domain/backup-archive'
import { isValidFileKey } from '../storage/file-keys'
import { listStoredFiles, readStoredFile } from '../storage/file-store'

/**
 * The files of the app's four buckets in a backup (16.7.0): listed, then copied to the job's folder while the
 * database is frozen (so files and rows match), a few at a time. Only files the app itself could have written are
 * taken (valid names, within the size the app stores); the storage probes are left out.
 */
const PROBE_PREFIX = '_probe/'
const PARALLEL_COPIES = 4

export interface StorageItem {
  role: BucketRole
  key: string
  bytes: number
  /** CRC-32 of the copied bytes (compared with a backup's entries by a restore) */
  crc?: number
}

/** The path of a file inside a folder of the job (never outside it, whatever the key). */
export function resolveItemPath(root: string, role: BucketRole, key: string): string {
  const base = resolve(root, role)
  const path = resolve(base, ...key.split('/'))
  if (!path.startsWith(`${base}${sep}`)) throw new Error('File key outside its folder')
  return path
}

/** Every file worth keeping, and how many were left out. */
export async function listStorageItems(): Promise<{ items: StorageItem[], skipped: number }> {
  const items: StorageItem[] = []
  let skipped = 0
  for (const role of BACKUP_BUCKET_ROLES) {
    for await (const file of listStoredFiles(role)) {
      if (file.key.startsWith(PROBE_PREFIX)) continue
      if (!isValidFileKey(role, file.key) || file.bytes > STORAGE.maxStoredFileBytes) skipped++
      else items.push({ role, key: file.key, bytes: file.bytes })
    }
  }
  return { items, skipped }
}

/** Runs `work` on every item, a few at a time; stops early when `shouldStop` says so. */
export async function processItems<TItem>(items: TItem[], work: (item: TItem) => Promise<void>, shouldStop: () => boolean): Promise<void> {
  let next = 0
  const runWorker = async (): Promise<void> => {
    while (next < items.length && !shouldStop()) {
      const item = items[next++]!
      await work(item)
    }
  }
  await Promise.all(Array.from({ length: Math.min(PARALLEL_COPIES, items.length) }, runWorker))
}

/** Copies the files to `root/<bucket>/<key>`. @returns how many were copied and how many had vanished meanwhile */
export async function copyStorageItems(items: StorageItem[], root: string, onBytes: (bytes: number) => void, shouldStop: () => boolean): Promise<{ copied: StorageItem[], vanished: number }> {
  const copied: StorageItem[] = []
  let vanished = 0
  await processItems(items, async (item) => {
    const data = await readStoredFile(item.role, item.key)
    if (!data) {
      vanished++
      onBytes(item.bytes)
      return
    }
    const path = resolveItemPath(root, item.role, item.key)
    await mkdir(dirname(path), { recursive: true, mode: 0o700 })
    await writeFile(path, data, { mode: 0o600 })
    copied.push({ ...item, bytes: data.length, crc: crc32(data) })
    onBytes(item.bytes)
  }, shouldStop)
  return { copied: copied.sort((left, right) => `${left.role}/${left.key}`.localeCompare(`${right.role}/${right.key}`)), vanished }
}

export function buildStorageEntryName(item: Pick<StorageItem, 'role' | 'key'>): string {
  return `storage/${item.role}/${item.key}`
}
