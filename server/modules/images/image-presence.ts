import { getDatabase } from '#server/core/database/connection'
import { describeError, logger } from '#server/core/logging/logger'
import { isBackupGateActive } from '../backups/backup-gate'
import { selectImageBucket } from '../storage/storage-config'
import { isLegacyCopyPending, listStoredFiles } from '../storage/file-store'

/**
 * Photos whose file is missing from the storage (16.7.0): lost in a failure, not in a restored backup, deleted by
 * hand. The server checks the buckets against the database (at start-up, after a restore and every few hours) and
 * also notices it whenever a photo is asked for and not found; the pages then get the "lost photo" picture instead
 * of an address that would fail.
 */
const missingImages = new Set<string>()
let isRefreshing = false

export function isImageMissing(imageId: string): boolean {
  return missingImages.has(imageId)
}

export function markImageMissing(imageId: string): void {
  if (!missingImages.has(imageId)) logger.warn('photo file missing from storage: the lost-photo picture is shown instead', { imageId })
  missingImages.add(imageId)
}

export function markImagePresent(imageId: string): void {
  missingImages.delete(imageId)
}

export function countMissingImages(): number {
  return missingImages.size
}

/** Compares every photo of the database with the files of its bucket. */
export async function refreshImagePresence(): Promise<void> {
  // While the files of 16 are still being copied a photo may live in the old bucket: only the reads tell then
  if (isRefreshing || isBackupGateActive() || isLegacyCopyPending()) return
  isRefreshing = true
  try {
    const stored = new Set<string>()
    for (const role of ['gifts', 'profiles'] as const) {
      for await (const file of listStoredFiles(role)) stored.add(`${role}/${file.key}`)
    }
    const images = await getDatabase()<{ id: string, userId: string, kind: 'gift' | 'avatar' | 'extra' }[]>`SELECT id, user_id, kind FROM images`
    const found = new Set<string>()
    for (const image of images) {
      if (!stored.has(`${selectImageBucket(image.kind)}/${image.userId}/${image.id}.webp`)) found.add(image.id)
    }
    missingImages.clear()
    for (const id of found) missingImages.add(id)
    if (found.size) logger.warn('photos missing from storage', { count: found.size })
  }
  catch (error) {
    logger.warn('photo presence not checked (tried again later)', { error: describeError(error) })
  }
  finally {
    isRefreshing = false
  }
}
