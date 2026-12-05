import type { BucketRole } from '#shared/contracts/infrastructure'
import { getDatabase } from '#server/core/database/connection'
import { describeError, logger } from '#server/core/logging/logger'
import { readStoredFile, writeStoredFile } from '../storage/file-store'
import { recordStoreFile, touchStoreFile } from '../storage/store-file-repository'

/**
 * The drawn pictures kept in the storage (gifts/_art/…, profiles/_art/…, assets/_derived/…), each drawn ONCE and
 * then copied: a rasterized SVG is never rasterized again while its stored WebP exists. Every one is listed in
 * store_files so the clean-up job can delete those nobody used for a long time (a later use draws it again).
 */
const TOUCH_EVERY_MS = 60 * 60_000
const lastTouched = new Map<string, number>()

/** Records a use (at most once an hour per process; a failure only delays the clean-up's view of it). */
export function recordArtUse(bucket: BucketRole, key: string): void {
  const now = Date.now()
  const memoryKey = `${bucket}/${key}`
  if (now - (lastTouched.get(memoryKey) ?? 0) < TOUCH_EVERY_MS) return
  lastTouched.set(memoryKey, now)
  touchStoreFile(getDatabase(), bucket, key).catch(error => logger.debug('art use not recorded', { key, error: describeError(error) }))
}

/** The stored picture, or null when it was never drawn (or the store cannot be read right now). */
export async function readArtPicture(bucket: BucketRole, key: string): Promise<Buffer | null> {
  const stored = await readStoredFile(bucket, key).catch(() => null)
  if (stored) recordArtUse(bucket, key)
  return stored
}

export async function keepArtPicture(bucket: BucketRole, key: string, webp: Buffer, label: string): Promise<void> {
  await writeStoredFile(bucket, key, webp)
  lastTouched.set(`${bucket}/${key}`, Date.now())
  await recordStoreFile(getDatabase(), { bucket, key, purpose: 'art', label, bytes: webp.length })
}
