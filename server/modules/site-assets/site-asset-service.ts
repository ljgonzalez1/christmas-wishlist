import { TUNING } from '#shared/config/tuning'
import { logger } from '#server/core/logging/logger'
import { computeSha256 } from '#server/core/security/tokens'
import { findSiteContentType, readBundledSiteAssets, SITE_ASSET_NAME_PATTERN } from './bundled-site-assets'
import { describeDerivedRasters, isDerivedRaster, listDerivedSources, readDerivedRaster } from './derived-site-rasters'

/** A site asset ready to serve. */
export interface SiteAssetContent {
  data: Buffer
  contentType: string
  etag: string
}

const ETAG_LENGTH = TUNING.serverModulesSiteAssetsSiteAssetService.ETAG_LENGTH

let assetIndex: Map<string, SiteAssetContent> | null = null
/** Pictures rasterized from a bundled SVG (derived-site-rasters): name → etag, known before they are drawn */
let derivedEtags = new Map<string, string>()

/**
 * Icons, backgrounds, the font, e-mail images and animations ship inside the image and are served from memory
 * (a few megabytes): nothing to upload, nothing that can drift from the code.
 */
export async function loadSiteAssets(): Promise<void> {
  const bundled = await readBundledSiteAssets()
  if (bundled.size === 0) logger.warn('no bundled site assets found')
  const index = new Map<string, SiteAssetContent>()
  for (const [name, data] of bundled) {
    const contentType = findSiteContentType(name)
    if (contentType) index.set(name, { data, contentType, etag: computeSha256(data).slice(0, ETAG_LENGTH) })
  }
  assetIndex = index
  const sourceEtags = new Map([...index].map(([name, asset]) => [name, asset.etag]))
  derivedEtags = new Map([...describeDerivedRasters(sourceEtags)].map(([name, fingerprint]) => [name, fingerprint.slice(0, ETAG_LENGTH)]))
}

async function readAssetIndex(): Promise<Map<string, SiteAssetContent>> {
  if (!assetIndex) await loadSiteAssets()
  return assetIndex ?? new Map()
}

/** name → fingerprint of every site asset (the installed app refreshes whatever changed). */
export async function listSiteAssetFingerprints(): Promise<Record<string, string>> {
  const index = await readAssetIndex()
  return { ...Object.fromEntries([...index].map(([name, asset]) => [name, asset.etag])), ...Object.fromEntries(derivedEtags) }
}

export async function findSiteAssetEtag(name: string): Promise<string | null> {
  if (!SITE_ASSET_NAME_PATTERN.test(name)) return null
  const index = await readAssetIndex()
  return index.get(name)?.etag ?? derivedEtags.get(name) ?? null
}

export async function readSiteAsset(name: string): Promise<SiteAssetContent | null> {
  if (!SITE_ASSET_NAME_PATTERN.test(name)) return null
  const index = await readAssetIndex()
  const bundled = index.get(name)
  if (bundled || !isDerivedRaster(name)) return bundled ?? null
  const etag = derivedEtags.get(name) ?? null
  const source = index.get(listDerivedSources()[name] ?? '')?.data ?? null
  const data = await readDerivedRaster(name, source, etag)
  return data && etag ? { data, contentType: 'image/webp', etag } : null
}
