import { TUNING } from '#shared/config/tuning'
import { SHARP_WEBP_OPTIONS } from '#shared/config/webp'
import sharp, { type Metadata } from 'sharp'
import { AVATAR_SIDE, GIFT_PHOTO_MAX_SIDE, UPLOAD_MAX_BYTES } from '#shared/constants/limits'
import { findStoredFloor, judgePhotoSize } from '#shared/media/photo-min-side'
import { getAppConfig } from '#server/core/config/app-config'
import { PayloadTooLargeError, UnprocessableContentError, UnsupportedMediaTypeError } from '#server/core/errors/app-errors'
import { readExifBasics } from './exif-reader'
import { detectImageFormat, readWebpSize } from './image-format'
import { runImageWork } from './image-work'

/** Facts about the uploaded original (never its location). */
export interface OriginalImageInfo {
  format: string
  width: number
  height: number
  bytes: number
  takenAt: Date | null
  camera: string | null
}

/** A photo re-encoded as WebP, without any metadata. */
export interface ProcessedImage {
  data: Buffer
  width: number
  height: number
  original: OriginalImageInfo
}

const MAX_INPUT_PIXELS = TUNING.serverModulesImagesImageProcessing.MAX_INPUT_PIXELS
/** 16.10.2: with a high minimum, a photo of twice that area (a 2:1 photo at the minimum) is still read */
const MIN_SIDE_AREA_FACTOR = 2
const MIN_AVATAR_SOURCE_SIDE = TUNING.serverModulesImagesImageProcessing.MIN_AVATAR_SOURCE_SIDE
const SUPPORTED_FORMATS = new Set(['jpeg', 'png', 'webp', 'gif', 'avif', 'heif'])
/** Decoders the app never needs (uploads are sniffed first): blocked as defence in depth against decoder bugs. */
const BLOCKED_DECODERS = ['VipsForeignLoadTiff', 'VipsForeignLoadVips', 'VipsForeignLoadSvg']

let isConcurrencyConfigured = false

/** Once per process: no decoder cache, the decoders the app never needs blocked, the admin's thread count. */
export function configureImageDecoders(): void {
  if (isConcurrencyConfigured) return
  isConcurrencyConfigured = true
  sharp.cache(false)
  sharp.block({ operation: BLOCKED_DECODERS })
  const threads = getAppConfig().IMAGE_CONCURRENCY
  if (threads > 0) sharp.concurrency(threads)
}

function rejectImage(messageKey: 'errors.imageEmpty' | 'errors.imageBroken' | 'errors.avatarSmall'): never {
  throw new UnprocessableContentError(messageKey)
}

/** The most pixels a photo may have: MAX_INPUT_PIXELS (8192 × 8192 since 16.13.0), or more when the admin's minimum asks for larger photos (16.10.2). */
export function computeMaxInputPixels(minSide: number): number {
  return Math.max(MAX_INPUT_PIXELS, minSide * minSide * MIN_SIDE_AREA_FACTOR)
}

async function readMetadata(data: Buffer, maxPixels: number): Promise<Metadata> {
  try {
    return await runImageWork(() => sharp(data, { limitInputPixels: maxPixels, failOn: 'error' }).metadata())
  }
  catch {
    return rejectImage('errors.imageBroken')
  }
}

/** Validates the upload and describes the original (EXIF rotation swaps the real dimensions). */
async function inspectImage(data: Buffer, maxPixels = MAX_INPUT_PIXELS): Promise<OriginalImageInfo> {
  configureImageDecoders()
  if (!data.length) rejectImage('errors.imageEmpty')
  if (data.length > UPLOAD_MAX_BYTES) throw new PayloadTooLargeError('errors.imageTooLarge')
  if (!detectImageFormat(data)) throw new UnsupportedMediaTypeError('errors.imageFormat')
  const metadata = await readMetadata(data, maxPixels)
  if (!metadata.format || !SUPPORTED_FORMATS.has(metadata.format) || !metadata.width || !metadata.height) {
    throw new UnsupportedMediaTypeError('errors.imageFormat')
  }
  const isRotated = (metadata.orientation ?? 1) >= 5
  return {
    format: metadata.format,
    width: isRotated ? metadata.height : metadata.width,
    height: isRotated ? metadata.width : metadata.height,
    bytes: data.length,
    ...readExifBasics(metadata.exif),
  }
}

function assembleResult(data: Buffer, original: OriginalImageInfo): ProcessedImage {
  const size = readWebpSize(data)
  if (!size) throw new Error('Image output is not a valid WebP')
  return { data, ...size, original }
}

/** Both sides reach the admin's minimum, and the photo is not so long that, kept at 4096, a side ends almost nothing. */
function assertGiftPhotoSize(original: OriginalImageInfo, minSide: number): void {
  const verdict = judgePhotoSize(original, minSide, getAppConfig().IMAGE_UPSCALE)
  if (verdict === 'tooSmall') throw new UnprocessableContentError('errors.imageSmall', { min: minSide, width: original.width, height: original.height })
  if (verdict === 'tooLong') throw new UnprocessableContentError('errors.imageLong', { min: findStoredFloor(minSide) })
}

/**
 * Gift photo (both sides at least the admin's minimum, 256 by default; 16.10.2: 32 … 8192) → WebP fitting 4096×4096,
 * never distorted: a larger one scaled down to it here, a smaller one stretched up to it (IMAGE_UPSCALE, on by
 * default), without EXIF or GPS data.
 */
export async function processGiftPhoto(data: Buffer, minSide: number): Promise<ProcessedImage> {
  const maxPixels = computeMaxInputPixels(minSide)
  const original = await inspectImage(data, maxPixels)
  assertGiftPhotoSize(original, minSide)
  const isUpscaleAllowed = getAppConfig().IMAGE_UPSCALE
  const output = await runImageWork(() => sharp(data, { limitInputPixels: maxPixels, failOn: 'error', animated: false })
    .rotate()
    .resize({ width: GIFT_PHOTO_MAX_SIDE, height: GIFT_PHOTO_MAX_SIDE, fit: 'inside', withoutEnlargement: !isUpscaleAllowed, kernel: 'lanczos3' })
    .webp(SHARP_WEBP_OPTIONS)
    .toBuffer())
  return assembleResult(output, original)
}

/**
 * A picture the server drew itself and already stored as its final WebP (the money and gift card pictures): taken
 * as it is, without decoding or encoding it again, so every gift that shows it costs no image work at all.
 */
export function adoptDrawnPicture(webp: Buffer): ProcessedImage {
  const size = readWebpSize(webp)
  if (!size) throw new Error('Drawn picture is not a valid WebP')
  if (size.width > GIFT_PHOTO_MAX_SIDE || size.height > GIFT_PHOTO_MAX_SIDE) throw new Error('Drawn picture is larger than a gift photo')
  return { data: webp, ...size, original: { format: 'webp', width: size.width, height: size.height, bytes: webp.length, takenAt: null, camera: null } }
}

/** The default picture (an SVG of the site) → the same square WebP as an uploaded avatar. */
export async function renderVectorAvatar(svg: Buffer): Promise<ProcessedImage> {
  const output = await runImageWork(() => sharp(svg, { density: 300, failOn: 'error' })
    .resize({ width: AVATAR_SIDE, height: AVATAR_SIDE, fit: 'cover', position: 'centre' })
    .webp(SHARP_WEBP_OPTIONS)
    .toBuffer())
  return assembleResult(output, { format: 'svg', width: AVATAR_SIDE, height: AVATAR_SIDE, bytes: svg.length, takenAt: null, camera: null })
}

/** Avatar → square WebP (centre crop when the photo is not square). */
export async function processAvatar(data: Buffer): Promise<ProcessedImage> {
  const original = await inspectImage(data)
  if (original.width < MIN_AVATAR_SOURCE_SIDE || original.height < MIN_AVATAR_SOURCE_SIDE) rejectImage('errors.avatarSmall')
  const output = await runImageWork(() => sharp(data, { limitInputPixels: MAX_INPUT_PIXELS, failOn: 'error', animated: false })
    .rotate()
    .resize({ width: AVATAR_SIDE, height: AVATAR_SIDE, fit: 'cover', position: 'centre' })
    .webp(SHARP_WEBP_OPTIONS)
    .toBuffer())
  return assembleResult(output, original)
}
