import sharp from 'sharp'
import { SHARP_WEBP_OPTIONS } from '#shared/config/webp'
import { runImageWork } from '../images/image-work'
import { decodeWithVectorLoader } from '../images/vector-loader'

/** Long side of the pictures before the photo pipeline (which stores them at most 2048 and in smaller sizes). */
const RENDER_LONG_SIDE = 1600
const VIEWBOX_PATTERN = /viewBox="\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)\s*"/
const CSS_PIXELS_PER_INCH = 72

function readViewBoxSide(svg: string): number {
  const match = VIEWBOX_PATTERN.exec(svg)
  return match ? Math.max(Number(match[1]), Number(match[2])) : RENDER_LONG_SIDE
}

/** SVG → transparent PNG of the given long side (librsvg through sharp: filters, gradients, clip paths, images). */
export async function rasterizeSvg(svg: string, longSide = RENDER_LONG_SIDE): Promise<Buffer> {
  const density = CSS_PIXELS_PER_INCH * longSide / readViewBoxSide(svg)
  return await decodeWithVectorLoader(() => runImageWork(() => sharp(Buffer.from(svg), { density, limitInputPixels: false }).png().toBuffer()))
}

/**
 * The finished picture: transparent edges trimmed, as the final WebP (lossy at the app's quality, exact alpha).
 * Drawn once and stored as it is: every gift that shows it gets these same bytes (see adoptDrawnPicture).
 */
export async function renderPicture(svg: string, longSide = RENDER_LONG_SIDE): Promise<Buffer> {
  const png = await rasterizeSvg(svg, longSide)
  return await runImageWork(async () => {
    const trimmed = await sharp(png).trim({ threshold: 1 }).toBuffer()
    return await sharp(trimmed).webp(SHARP_WEBP_OPTIONS).toBuffer()
  })
}
