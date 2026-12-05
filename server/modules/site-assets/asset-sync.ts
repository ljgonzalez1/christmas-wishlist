import { computeSha256 } from '#server/core/security/tokens'
import { describeError, logger } from '#server/core/logging/logger'
import { deleteStoredFile, readStoredFile, writeStoredFile } from '../storage/file-store'
import { readBundledSiteAssets } from './bundled-site-assets'

/**
 * The system's files (icons, pictures, e-mail images, animations: everything the first paint does not need, which
 * the build bundles instead) are copied into the assets bucket on every start: only the missing or changed ones,
 * known from a small manifest kept in the bucket itself; files a new version no longer ships are deleted. Pages
 * keep working while the bucket is unreachable: the app answers them from the copy it holds in memory.
 */
const MANIFEST_KEY = '_manifest.json'

export interface AssetSyncResult {
  uploaded: number
  kept: number
  removed: number
}

async function readManifest(): Promise<Record<string, string>> {
  const raw = await readStoredFile('assets', MANIFEST_KEY).catch(() => null)
  if (!raw) return {}
  try {
    const parsed = JSON.parse(raw.toString('utf8')) as unknown
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as Record<string, string> : {}
  }
  catch {
    return {}
  }
}

export async function syncSiteAssetsToBucket(): Promise<AssetSyncResult> {
  const bundled = await readBundledSiteAssets()
  const previous = await readManifest()
  const next: Record<string, string> = {}
  const result: AssetSyncResult = { uploaded: 0, kept: 0, removed: 0 }
  for (const [name, data] of bundled) {
    const fingerprint = computeSha256(data)
    next[name] = fingerprint
    if (previous[name] === fingerprint) {
      result.kept++
      continue
    }
    await writeStoredFile('assets', name, data)
    result.uploaded++
  }
  for (const name of Object.keys(previous)) {
    if (name in next) continue
    await deleteStoredFile('assets', name).catch(error => logger.warn('old system file not deleted from the assets bucket', { name, error: describeError(error) }))
    result.removed++
  }
  await writeStoredFile('assets', MANIFEST_KEY, Buffer.from(JSON.stringify(next)))
  return result
}
