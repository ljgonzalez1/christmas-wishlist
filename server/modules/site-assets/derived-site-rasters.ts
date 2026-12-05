import sharp from 'sharp'
import { SHARP_WEBP_OPTIONS } from '#shared/config/webp'
import { computeSha256 } from '#server/core/security/tokens'
import { isSetupComplete } from '#server/core/config/bootstrap-file'
import { describeError, logger } from '#server/core/logging/logger'
import { rasterizeSvg } from '../card-art/card-rasterizer'
import { keepArtPicture, readArtPicture } from '../card-art/art-store'
import { runImageWork } from '../images/image-work'
import { buildDerivedKey } from '../storage/file-keys'

/**
 * The site's SVG pictures that pages show many times (the default gift and person pictures) also exist as WebP:
 * rasterized ONCE from the SVG, kept in the file store under the SVG's fingerprint (`_art/site-…`) and in memory,
 * so no restart and no visitor ever rasterizes them again; browsers keep them in the installed app's cache. The SVG
 * stays the fallback. A changed SVG gets a new fingerprint: drawn again once.
 */
interface DerivedRaster {
  source: string
  longSide: number
}

const DERIVED_RASTERS: Readonly<Record<string, DerivedRaster>> = {
  'gift-default.webp': { source: 'gift-default.svg', longSide: 640 },
  'avatar-default.webp': { source: 'avatar-default.svg', longSide: 384 },
}
/** Bumped when the way they are drawn changes */
const RASTER_VERSION = 'site-raster-1'
const FINGERPRINT_LENGTH = 16
const drawn = new Map<string, Buffer>()
const drawing = new Map<string, Promise<Buffer>>()

export function isDerivedRaster(name: string): boolean {
  return name in DERIVED_RASTERS
}

/** name → fingerprint of the drawn file, known WITHOUT drawing it (the source's fingerprint + how it is drawn). */
export function describeDerivedRasters(sourceEtags: ReadonlyMap<string, string>): Map<string, string> {
  const fingerprints = new Map<string, string>()
  for (const [name, raster] of Object.entries(DERIVED_RASTERS)) {
    const sourceEtag = sourceEtags.get(raster.source)
    if (sourceEtag) fingerprints.set(name, computeSha256(`${sourceEtag}|${RASTER_VERSION}|${raster.longSide}|${SHARP_WEBP_OPTIONS.quality}`).slice(0, FINGERPRINT_LENGTH * 2))
  }
  return fingerprints
}

async function rasterize(raster: DerivedRaster, svg: Buffer): Promise<Buffer> {
  const png = await rasterizeSvg(svg.toString('utf8'), raster.longSide)
  return await runImageWork(() => sharp(png).webp(SHARP_WEBP_OPTIONS).toBuffer())
}

async function drawAndKeep(name: string, raster: DerivedRaster, svg: Buffer, fingerprint: string): Promise<Buffer> {
  // The file store exists once the setup is done; before that the picture lives in memory only
  const key = buildDerivedKey(name.replace(/\.webp$/, ''), fingerprint.slice(0, FINGERPRINT_LENGTH))
  const canStore = isSetupComplete()
  const stored = canStore ? await readArtPicture('assets', key) : null
  if (stored) return stored
  const webp = await rasterize(raster, svg)
  if (canStore) await keepArtPicture('assets', key, webp, name).catch(error => logger.warn('site picture not kept in the file store', { name, error: describeError(error) }))
  return webp
}

/** The WebP of a derived picture (drawn now the first time; the result is kept), or null without its SVG. */
export async function readDerivedRaster(name: string, svg: Buffer | null, fingerprint: string | null): Promise<Buffer | null> {
  const raster = DERIVED_RASTERS[name]
  if (!raster || !svg || !fingerprint) return null
  const memoryKey = `${name}|${fingerprint}`
  const known = drawn.get(memoryKey)
  if (known) return known
  const pending = drawing.get(memoryKey) ?? drawAndKeep(name, raster, svg, fingerprint).finally(() => drawing.delete(memoryKey))
  drawing.set(memoryKey, pending)
  const webp = await pending
  drawn.set(memoryKey, webp)
  return webp
}

export function listDerivedSources(): Record<string, string> {
  return Object.fromEntries(Object.entries(DERIVED_RASTERS).map(([name, raster]) => [name, raster.source]))
}
