import { STORAGE } from '#shared/config/storage'
import { BUCKET_ROLES, type StorageConnection } from '#shared/contracts/infrastructure'
import { describeError, logger } from '#server/core/logging/logger'
import { isValidFileKey } from './file-keys'
import { listStoredFiles, readStoredFile, writeStoredFile } from './file-store'

/**
 * Moving to another storage after the setup: every file of the four buckets is copied to the new storage (same
 * bucket names, created by the check before) BEFORE the site switches to it, so no photo goes missing. The old
 * storage is left as it was (the admin deletes it when satisfied). Files that are not ours (other keys) are skipped.
 */
export interface CloneResult {
  copied: number
  skipped: number
  failed: number
}

export async function cloneStoredFiles(from: StorageConnection, to: StorageConnection): Promise<CloneResult> {
  const result: CloneResult = { copied: 0, skipped: 0, failed: 0 }
  for (const role of BUCKET_ROLES) {
    for await (const file of listStoredFiles(role, '', from)) {
      if (!isValidFileKey(role, file.key)) {
        result.skipped++
        continue
      }
      try {
        const data = await readStoredFile(role, file.key, STORAGE.maxStoredFileBytes, from)
        if (data) await writeStoredFile(role, file.key, data, to)
        result.copied += data ? 1 : 0
      }
      catch (error) {
        result.failed++
        logger.warn('file not copied to the new storage', { bucket: role, key: file.key.slice(0, 80), error: describeError(error) })
      }
    }
  }
  return result
}
