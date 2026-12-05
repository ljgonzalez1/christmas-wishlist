import type { BucketRole } from '#shared/contracts/infrastructure'
import { getBootstrap, saveBootstrap } from '#server/core/config/bootstrap-file'
import { getDatabase } from '#server/core/database/connection'
import { describeError, logger } from '#server/core/logging/logger'
import { isPhotoKey, isValidFileKey, readPhotoKeyImageId } from './file-keys'
import { isLegacyCopyPending, isRoleOnLegacy, listLegacyFiles, listStoredFiles, readLegacyFile, writeStoredFile } from './file-store'

/**
 * Upgrade from 16: every file of the old single bucket is COPIED into its new bucket (account photos → profiles,
 * gift photos and drawings → gifts, e-mail web copies and log copies → app), in the background, while the site
 * keeps serving (a file not copied yet is read from the old bucket, see file-store). Nothing is deleted: the old
 * bucket stays as it was, a full backup, until the admin removes it (deleteme.upgrade.md). Files no row knows of
 * (left-overs) are not copied. Once everything is copied, bootstrap.json says so and the old bucket is no longer read.
 */
export interface LegacyCopyResult {
  copied: number
  present: number
  skipped: number
  failed: number
}

const PAGE = 200

/** The bucket a file of 16 belongs to; null for files that are not the app's own or that no row knows of. */
function classifyKeys(keys: readonly string[], photoKinds: ReadonlyMap<string, string>): Map<string, BucketRole> {
  const roles = new Map<string, BucketRole>()
  for (const key of keys) {
    if (key.startsWith('_mail/') || key.startsWith('_logs/')) roles.set(key, 'app')
    else if (key.startsWith('_art/')) roles.set(key, 'gifts')
    else if (isPhotoKey(key)) {
      const kind = photoKinds.get(readPhotoKeyImageId(key) ?? '')
      if (kind) roles.set(key, kind === 'avatar' ? 'profiles' : 'gifts')
    }
  }
  return roles
}

async function readPhotoKinds(keys: readonly string[]): Promise<Map<string, string>> {
  const ids = keys.filter(isPhotoKey).map(readPhotoKeyImageId).filter((id): id is string => id !== null)
  if (!ids.length) return new Map()
  const runner = getDatabase()
  const rows = await runner<{ id: string, kind: string }[]>`SELECT id, kind FROM images WHERE id = ANY(${ids}::text[])`
  return new Map(rows.map(row => [row.id, row.kind]))
}

async function listPresentKeys(role: BucketRole): Promise<Set<string>> {
  const present = new Set<string>()
  if (isRoleOnLegacy(role)) return present
  for await (const file of listStoredFiles(role)) present.add(file.key)
  return present
}

async function copyPage(keys: string[], present: Map<BucketRole, Set<string>>, result: LegacyCopyResult): Promise<void> {
  const roles = classifyKeys(keys, await readPhotoKinds(keys))
  for (const key of keys) {
    const role = roles.get(key)
    if (!role || !isValidFileKey(role, key) || isRoleOnLegacy(role)) {
      result.skipped++
      continue
    }
    if (present.get(role)?.has(key)) {
      result.present++
      continue
    }
    try {
      const data = await readLegacyFile(role, key)
      if (!data) {
        result.skipped++
        continue
      }
      await writeStoredFile(role, key, data)
      present.get(role)?.add(key)
      result.copied++
    }
    catch (error) {
      result.failed++
      logger.warn('upgrade from 16: a file was not copied yet (tried again later)', { bucket: role, key: key.slice(0, 80), error: describeError(error) })
    }
  }
}

/** One pass over the old bucket; marks the copy as done when nothing failed and no role stays in the old bucket. */
export async function copyLegacyFiles(): Promise<LegacyCopyResult | null> {
  const legacy = getBootstrap().legacyStorage
  if (!legacy || !isLegacyCopyPending()) return null
  const result: LegacyCopyResult = { copied: 0, present: 0, skipped: 0, failed: 0 }
  const present = new Map<BucketRole, Set<string>>()
  for (const role of ['profiles', 'gifts', 'app'] as const) present.set(role, await listPresentKeys(role))
  let page: string[] = []
  for await (const file of listLegacyFiles()) {
    page.push(file.key)
    if (page.length < PAGE) continue
    await copyPage(page, present, result)
    page = []
  }
  if (page.length) await copyPage(page, present, result)
  const isDone = result.failed === 0 && !(['profiles', 'gifts', 'app'] as const).some(isRoleOnLegacy)
  logger.info(isDone ? 'upgrade from 16: every file is in its new bucket (the old bucket is kept untouched)' : 'upgrade from 16: files copied so far', { ...result, legacyBucket: legacy.bucket })
  if (isDone) await saveBootstrap({ legacyStorage: { ...legacy, copiedAt: new Date().toISOString() } })
  return result
}
