import { TUNING } from '#shared/config/tuning'
import type { BucketRole } from '#shared/contracts/infrastructure'
import { getDatabase } from '#server/core/database/connection'
import type { StoredObject } from '#server/core/storage/s3-client'
import { describeError, logger } from '#server/core/logging/logger'
import { listKnownImageIds } from '../images/image-repository'
import { listKnownArchiveKeys } from '../mail/mail-archive-repository'
import { isPhotoKey, isValidFileKey, readPhotoKeyImageId } from './file-keys'
import { deleteStoredFile, isRoleOnLegacy, listStoredFiles } from './file-store'
import { listTrackedKeys } from './store-file-repository'

/**
 * Housekeeping of the buckets themselves: a file that no row knows of any more (a photo whose image was deleted
 * while the storage was down, a drawing or a log copy whose row is gone, a web copy of an e-mail past its row, a
 * forgotten probe) is deleted once it is old enough. The assets bucket holds the system's files and is never swept
 * (only its probes). Keys that are not the app's own shape are left alone: the bucket may be shared.
 */
const MIN_AGE_MS = TUNING.serverModulesBootstrapCleanupJob.STORAGE_SWEEP_MIN_AGE_HOURS * 60 * 60_000
const PAGE_SIZE = TUNING.serverModulesBootstrapCleanupJob.STORAGE_SWEEP_PAGE
const SWEPT_ROLES: readonly BucketRole[] = ['profiles', 'gifts', 'app', 'assets']
const PROBE_PREFIX = '_probe/'

export interface SweepResult {
  checked: number
  deleted: number
}

/** The keys of this page that some row still needs. */
async function findLiveKeys(role: BucketRole, keys: string[]): Promise<Set<string>> {
  const runner = getDatabase()
  const live = new Set<string>()
  if (role === 'assets') return new Set(keys.filter(key => !key.startsWith(PROBE_PREFIX)))
  // A photo and its smaller copies live as long as the image's row
  const photoKeys = keys.filter(isPhotoKey)
  const imageIds = [...new Set(photoKeys.map(readPhotoKeyImageId).filter((id): id is string => id !== null))]
  const knownImages = await listKnownImageIds(runner, imageIds)
  for (const key of photoKeys) if (knownImages.has(readPhotoKeyImageId(key) ?? '')) live.add(key)
  const mailKeys = keys.filter(key => key.startsWith('_mail/'))
  for (const key of await listKnownArchiveKeys(runner, mailKeys)) live.add(key)
  const trackedCandidates = keys.filter(key => key.startsWith('_art/') || key.startsWith('_logs/'))
  for (const key of await listTrackedKeys(runner, role, trackedCandidates)) live.add(key)
  return live
}

async function sweepPage(role: BucketRole, page: StoredObject[], result: SweepResult): Promise<void> {
  const candidates = page.filter(file => isValidFileKey(role, file.key) && Date.now() - file.modifiedAt.getTime() >= MIN_AGE_MS).map(file => file.key)
  result.checked += page.length
  const live = await findLiveKeys(role, candidates)
  for (const key of candidates) {
    if (live.has(key)) continue
    await deleteStoredFile(role, key)
    result.deleted++
  }
}

export async function sweepStoredFiles(): Promise<SweepResult> {
  const result: SweepResult = { checked: 0, deleted: 0 }
  for (const role of SWEPT_ROLES) {
    // A role kept in the old bucket of 16 shares it with the others: never swept (each role would delete the rest)
    if (isRoleOnLegacy(role)) continue
    try {
      let page: StoredObject[] = []
      for await (const file of listStoredFiles(role)) {
        page.push(file)
        if (page.length < PAGE_SIZE) continue
        await sweepPage(role, page, result)
        page = []
      }
      if (page.length) await sweepPage(role, page, result)
    }
    catch (error) {
      logger.warn('bucket sweep stopped', { bucket: role, error: describeError(error) })
    }
  }
  if (result.deleted) logger.info('files no row needed were deleted from the buckets', { ...result })
  return result
}
