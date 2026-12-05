import sharp from 'sharp'
import { runImageWork } from '../images/image-work'
import { chooseOutline } from './card-colors'

/**
 * The company's logo prepared for the card: trimmed to its drawing, at a fixed size, with a high-contrast outline
 * around its shape (grown from its transparency) so it reads on any card color.
 */
const LOGO_LONG_SIDE = 480
const OUTLINE_PIXELS = 9
/** Pixels of the logo that count for its color (half-transparent edges do not) */
const SOLID_ALPHA = 128
const SAMPLE_SIDE = 48
/** Low enough that the blurred edge becomes a solid band about as wide as the outline */
const GROWN_ALPHA_THRESHOLD = 6

export interface PreparedLogo {
  png: Buffer
  width: number
  height: number
}

function parseHex(color: string): { r: number, g: number, b: number } {
  const value = Number.parseInt(color.slice(1), 16)
  return { r: (value >> 16) & 0xff, g: (value >> 8) & 0xff, b: value & 0xff }
}

/** The logo's silhouette grown by the outline's width, painted in the outline color. */
async function buildOutline(logo: Buffer, width: number, height: number, color: string): Promise<Buffer> {
  // One pipeline per step: sharp runs its operations in a fixed order of its own (threshold before blur, etc.)
  const shape = await sharp(logo).extractChannel('alpha').png().toBuffer()
  const blurred = await sharp(shape).blur(OUTLINE_PIXELS / 2).png().toBuffer()
  const alpha = await sharp(blurred).threshold(GROWN_ALPHA_THRESHOLD).extractChannel(0).png().toBuffer()
  const { r: red, g: green, b: blue } = parseHex(color)
  return await sharp({ create: { width, height, channels: 3, background: { r: red, g: green, b: blue } } })
    .joinChannel(alpha)
    .png()
    .toBuffer()
}

/**
 * The outline that sets the logo apart from anything around it: dark around a light logo, light around a dark one
 * (a dark outline around a dark wordmark would melt it into a blot).
 */
export async function chooseLogoOutline(source: Buffer): Promise<string> {
  const { data, info } = await runImageWork(() => sharp(source).ensureAlpha().resize(SAMPLE_SIDE, SAMPLE_SIDE, { fit: 'inside' }).raw().toBuffer({ resolveWithObject: true }))
  const sums = [0, 0, 0]
  let count = 0
  for (let offset = 0; offset < data.length; offset += info.channels) {
    if (data[offset + 3]! < SOLID_ALPHA) continue
    for (const channel of [0, 1, 2]) sums[channel]! += data[offset + channel]!
    count++
  }
  const mean = sums.map(sum => Math.round(sum / Math.max(count, 1)).toString(16).padStart(2, '0')).join('')
  return chooseOutline(`#${mean}`)
}

export function prepareLogo(source: Buffer, outlineColor: string): Promise<PreparedLogo> {
  return runImageWork(() => buildPreparedLogo(source, outlineColor))
}

async function buildPreparedLogo(source: Buffer, outlineColor: string): Promise<PreparedLogo> {
  const trimmed = await sharp(source).ensureAlpha().trim({ threshold: 1 }).toBuffer()
  const resized = await sharp(trimmed)
    .resize({ width: LOGO_LONG_SIDE, height: LOGO_LONG_SIDE, fit: 'inside', withoutEnlargement: false, kernel: 'lanczos3' })
    .extend({ top: OUTLINE_PIXELS, bottom: OUTLINE_PIXELS, left: OUTLINE_PIXELS, right: OUTLINE_PIXELS, background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer({ resolveWithObject: true })
  const { width, height } = resized.info
  const outline = await buildOutline(resized.data, width, height, outlineColor)
  const png = await sharp(outline).composite([{ input: resized.data }]).png({ compressionLevel: 9 }).toBuffer()
  return { png, width, height }
}
