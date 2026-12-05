import sharp from 'sharp'
import { configureImageDecoders } from '../../images/image-processing'
import { runImageWork } from '../../images/image-work'
import { decodeWithVectorLoader } from '../../images/vector-loader'
import { describeLogoColors } from '../color-clusters'
import { extractIcoPng, isIcoDocument, isSvgDocument } from './icon-formats'
import { fetchPublicResource } from './safe-fetch'
import { sanitizeSvg } from './svg-sanitizer'

/**
 * The company's logo: the first candidate (logos first, then icons) that is a real picture WITH transparency. A
 * JPEG, or a PNG/WebP/AVIF/GIF whose pixels are all opaque, is a photo or a tile, not a logo: it is skipped.
 */
export interface FoundLogo {
  png: Buffer
  averageColor: string
  /** Many colors, none dominant: the site's main color suits the card better */
  isMulticolor: boolean
  /** Where it came from: its address, or null for an SVG written inside the page */
  source: string | null
}

export interface LogoCandidate {
  url?: string
  svg?: string
  fill?: string | null
}

const IMAGE_LIMITS = { maxBytes: 3_000_000, timeoutMs: 6000, accept: 'image/svg+xml,image/png,image/webp,image/avif,image/gif,image/*;q=0.8' }
const SVG_RENDER_SIDE = 512
const MIN_SIDE = 32
const MAX_ASPECT = 8
const SAMPLE_SIDE = 64
const KEPT_SIDE = 480
/** At least this share of clearly transparent pixels, and this share of solid ones */
const MIN_TRANSPARENT_SHARE = 0.03
const MIN_SOLID_SHARE = 0.04

async function rasterizeSvgLogo(svg: string, fill: string | null): Promise<Buffer | null> {
  const safe = sanitizeSvg(svg, fill)
  if (!safe) return null
  const png = await decodeWithVectorLoader(() => runImageWork(() => sharp(Buffer.from(safe), { density: 300, limitInputPixels: 40_000_000 }).png().toBuffer()))
  return await runImageWork(() => sharp(png).resize({ width: SVG_RENDER_SIDE, height: SVG_RENDER_SIDE, fit: 'inside' }).png().toBuffer())
}

async function decodeCandidate(candidate: LogoCandidate): Promise<Buffer | null> {
  if (candidate.svg) return await rasterizeSvgLogo(candidate.svg, candidate.fill ?? null)
  if (!candidate.url) return null
  const fetched = await fetchPublicResource(candidate.url, IMAGE_LIMITS)
  if (fetched.status >= 400) return null
  if (isSvgDocument(fetched.contentType, fetched.body)) return await rasterizeSvgLogo(fetched.body.toString('utf8'), candidate.fill ?? null)
  if (isIcoDocument(fetched.contentType, fetched.body)) return extractIcoPng(fetched.body)
  return fetched.body
}

async function measureLogo(image: Buffer): Promise<FoundLogo | null> {
  const metadata = await sharp(image, { animated: false, limitInputPixels: 40_000_000 }).metadata()
  if (!metadata.hasAlpha || !metadata.width || !metadata.height) return null
  const longSide = Math.max(metadata.width, metadata.height)
  if (longSide < MIN_SIDE || longSide / Math.min(metadata.width, metadata.height) > MAX_ASPECT) return null
  // Kept small (it is stored with the gift to draw the card again): the card never shows it larger
  const png = await sharp(image, { animated: false, limitInputPixels: 40_000_000 })
    .resize({ width: KEPT_SIDE, height: KEPT_SIDE, fit: 'inside', withoutEnlargement: true }).png().toBuffer()
  const { data, info } = await sharp(png).ensureAlpha().resize(SAMPLE_SIDE, SAMPLE_SIDE, { fit: 'inside' }).raw().toBuffer({ resolveWithObject: true })
  const samples: { color: string, weight: number }[] = []
  let transparent = 0
  let solid = 0
  for (let offset = 0; offset < data.length; offset += info.channels) {
    const alpha = data[offset + 3]!
    if (alpha < 16) transparent++
    if (alpha > 200) solid++
    if (alpha > 32) samples.push({ color: `#${[data[offset]!, data[offset + 1]!, data[offset + 2]!].map(channel => channel.toString(16).padStart(2, '0')).join('')}`, weight: alpha })
  }
  const pixels = data.length / info.channels
  if (transparent / pixels < MIN_TRANSPARENT_SHARE || solid / pixels < MIN_SOLID_SHARE) return null
  const colors = describeLogoColors(samples)
  return colors ? { png, averageColor: colors.color, isMulticolor: colors.isMulticolor, source: null } : null
}

/** Checks the picture and, when it is a usable logo, measures its average color (weighted by opacity). */
function inspectLogo(image: Buffer): Promise<FoundLogo | null> {
  configureImageDecoders()
  return runImageWork(() => measureLogo(image))
}

/** The first usable logo among the candidates (each one tried in turn; failures just move on). */
export async function findLogo(candidates: readonly LogoCandidate[]): Promise<FoundLogo | null> {
  for (const candidate of candidates) {
    const logo = await decodeCandidate(candidate).then(image => (image ? inspectLogo(image) : null)).catch(() => null)
    if (logo) return { ...logo, source: candidate.url ?? null }
  }
  return null
}
