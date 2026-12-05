import { TUNING } from '#shared/config/tuning'
import { WEBP } from '#shared/config/webp'
import { convertCanvasToBlob, createCanvas, getDrawingContext } from './image-canvas'
import { ImageError } from './image-error'
import { detectImageKind } from './image-sniffing'

/** JPEG needs a slightly higher quality to look like WebP at the same setting */
const JPEG_QUALITY_BONUS = TUNING.appUtilsImageImageEncoding.JPEG_QUALITY_BONUS
/** A file still too heavy is made smaller in pixels first: each try keeps this share of each side */
const SHRINK_FACTOR = TUNING.appUtilsImageImageEncoding.SHRINK_FACTOR
const MAX_SHRINKS = TUNING.appUtilsImageImageEncoding.MAX_SHRINKS
/** When it may not get smaller (it would fall under the admin's minimum), a lower quality instead (16.10.2) */
const LOWER_QUALITIES: readonly number[] = TUNING.appUtilsImageImageEncoding.LOWER_QUALITIES

/** WebP (lossy) where the browser can encode it, JPEG otherwise (older Safari). */
async function encodeOnce(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  const webp = await convertCanvasToBlob(canvas, 'image/webp', quality)
  const blob = webp?.type === 'image/webp' ? webp : await convertCanvasToBlob(canvas, 'image/jpeg', Math.min(1, quality + JPEG_QUALITY_BONUS))
  if (!blob) throw new ImageError('image.convertFailed')
  return blob
}

function reduceCanvas(canvas: HTMLCanvasElement): HTMLCanvasElement {
  const smaller = createCanvas(Math.max(1, Math.round(canvas.width * SHRINK_FACTOR)), Math.max(1, Math.round(canvas.height * SHRINK_FACTOR)))
  getDrawingContext(smaller).drawImage(canvas, 0, 0, smaller.width, smaller.height)
  return smaller
}

/** A smaller copy still meets the minimum on both sides. */
function canShrink(canvas: HTMLCanvasElement, minSide: number): boolean {
  return Math.round(Math.min(canvas.width, canvas.height) * SHRINK_FACTOR) >= minSide
}

/**
 * Re-encodes the canvas (which drops EXIF and GPS) at the app's WebP quality and checks the result is really WebP or
 * JPEG. A result over the limit is drawn a little smaller and encoded again at the SAME quality; when it may not get
 * smaller (`minSide`: the admin's minimum for gift photos), it is encoded at a lower quality instead (the server
 * scales such a large photo down to 4096 px anyway).
 */
export async function encodeCanvas(canvas: HTMLCanvasElement, maxBytes: number, minSide = 1): Promise<File> {
  let current = canvas
  let quality: number = WEBP.browserQuality
  let shrinks = 0
  let qualitySteps = 0
  while (true) {
    const blob = await encodeOnce(current, quality)
    const kind = await detectImageKind(blob)
    if (kind !== 'webp' && kind !== 'jpeg') throw new ImageError('image.unexpectedFormat')
    if (blob.size <= maxBytes) return new File([blob], kind === 'webp' ? 'photo.webp' : 'photo.jpg', { type: blob.type })
    if (shrinks < MAX_SHRINKS && canShrink(current, minSide)) {
      current = reduceCanvas(current)
      shrinks++
    }
    else if (qualitySteps < LOWER_QUALITIES.length) {
      quality = Math.min(quality, LOWER_QUALITIES[qualitySteps]!)
      qualitySteps++
    }
    else {
      throw new ImageError('image.stillHeavy')
    }
  }
}
