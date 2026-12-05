import { TUNING } from '#shared/config/tuning'
import { AVATAR_SIDE, CLIENT_INPUT_MAX_BYTES, UPLOAD_MAX_BYTES } from '#shared/constants/limits'
import { findStoredFloor, judgePhotoSize, planUploadSize, type PixelSize } from '#shared/media/photo-min-side'
import { createCanvas, getDrawingContext } from './image-canvas'
import { encodeCanvas } from './image-encoding'
import { ImageError } from './image-error'
import { detectImageKind } from './image-sniffing'

/**
 * Image pipeline in the browser: check the file (size, magic bytes, decodable), scale without distortion,
 * re-encode (dropping EXIF/GPS) and check the result. The server repeats every check; this only saves data
 * and reports problems early.
 */

export interface PreparedImage {
  file: File
  width: number
  height: number
  previewUrl: string
}

/** Rectangle of the source image, in source pixels. */
export interface SourceArea {
  left: number
  top: number
  width: number
  height: number
}

const AVATAR_MIN_SOURCE_SIDE = TUNING.appUtilsImageImagePreparation.AVATAR_MIN_SOURCE_SIDE
const AVATAR_MAX_BYTES = TUNING.appUtilsImageImagePreparation.AVATAR_MAX_BYTES
/** Room left in the upload limit for the rest of the multipart body */
const MULTIPART_OVERHEAD_BYTES = TUNING.appUtilsImageImagePreparation.MULTIPART_OVERHEAD_BYTES
const SAFE_CANVAS_PIXELS = TUNING.appUtilsImageImagePreparation.SAFE_CANVAS_PIXELS

/** Decodes any supported image, keeping the camera orientation. */
export async function decodeImage(input: Blob): Promise<ImageBitmap> {
  if (input.size === 0) throw new ImageError('image.empty')
  if (input.size > CLIENT_INPUT_MAX_BYTES) throw new ImageError('image.tooHeavy')
  const kind = await detectImageKind(input)
  if (!kind) throw new ImageError('image.notImage')
  try {
    return await createImageBitmap(input, { imageOrientation: 'from-image' })
  }
  catch {
    throw new ImageError(kind === 'heic' ? 'image.heic' : 'image.unreadable')
  }
}

/**
 * Whether a photo (or the part of it that was framed) may be a gift photo: both sides at least the admin's minimum
 * (16.10.2: 32 … 8192 px, 256 by default) and not so long that, kept at 4096 px, a side ends almost nothing.
 */
export function assertGiftPhotoSize(size: PixelSize, minSide: number): void {
  const verdict = judgePhotoSize(size, minSide, true)
  if (verdict === 'tooSmall') throw new ImageError('image.tooSmall', { min: minSide, width: size.width, height: size.height })
  if (verdict === 'tooLong') throw new ImageError('image.tooLong', { min: findStoredFloor(minSide) })
}

/**
 * Gift photo from the framed area of the source: only ever scaled DOWN here, to fit 4096×4096 — or less, when that
 * would leave a side under the admin's minimum: then it is sent larger and the server scales it down to 4096 itself
 * (16.10.2). Never distorted, never cut beyond what the person framed; re-encoded without EXIF or GPS.
 */
export async function prepareGiftPhoto(source: CanvasImageSource, area: SourceArea, minSide: number): Promise<PreparedImage> {
  const framed = { width: Math.round(area.width), height: Math.round(area.height) }
  assertGiftPhotoSize(framed, minSide)
  const { width, height } = planUploadSize(framed, minSide)
  try {
    const canvas = createCanvas(width, height)
    getDrawingContext(canvas).drawImage(source, area.left, area.top, area.width, area.height, 0, 0, width, height)
    const file = await encodeCanvas(canvas, UPLOAD_MAX_BYTES - MULTIPART_OVERHEAD_BYTES, minSide)
    return { file, width, height, previewUrl: URL.createObjectURL(file) }
  }
  catch (error) {
    // Phones refuse very large canvases (iPhone: 4096 × 4096): say so instead of "could not convert"
    if (width * height > SAFE_CANVAS_PIXELS && !(error instanceof ImageError && error.messageKey === 'image.stillHeavy')) {
      throw new ImageError('image.deviceLimit', { width, height })
    }
    throw error
  }
}

/** Decodes an image for the avatar cropper (at least 64×64). */
export async function decodeAvatarSource(input: Blob): Promise<ImageBitmap> {
  const bitmap = await decodeImage(input)
  if (bitmap.width >= AVATAR_MIN_SOURCE_SIDE && bitmap.height >= AVATAR_MIN_SOURCE_SIDE) return bitmap
  bitmap.close()
  throw new ImageError('image.avatarSmall')
}

/** A square area of the source → the 256×256 avatar. */
export async function renderAvatar(source: CanvasImageSource, area: SourceArea): Promise<PreparedImage> {
  const canvas = createCanvas(AVATAR_SIDE, AVATAR_SIDE)
  getDrawingContext(canvas).drawImage(source, area.left, area.top, area.width, area.height, 0, 0, AVATAR_SIDE, AVATAR_SIDE)
  const file = await encodeCanvas(canvas, AVATAR_MAX_BYTES)
  return { file, width: AVATAR_SIDE, height: AVATAR_SIDE, previewUrl: URL.createObjectURL(file) }
}

/** A copy rotated in 90° steps, usable as an image source. */
export function rotateImageSource(source: ImageBitmap | HTMLCanvasElement, quarterTurns: number): ImageBitmap | HTMLCanvasElement {
  const turns = ((quarterTurns % 4) + 4) % 4
  if (!turns) return source
  const isSideways = turns % 2 === 1
  const canvas = createCanvas(isSideways ? source.height : source.width, isSideways ? source.width : source.height)
  const context = getDrawingContext(canvas)
  context.translate(canvas.width / 2, canvas.height / 2)
  context.rotate((turns * Math.PI) / 2)
  context.drawImage(source, -source.width / 2, -source.height / 2)
  return canvas
}

/** The first image file of a file list, a drop or a paste. */
export function findImageFile(list: FileList | DataTransferItemList | null | undefined): File | null {
  if (!list) return null
  for (const item of Array.from(list as ArrayLike<File | DataTransferItem>)) {
    const file = item instanceof File ? item : (item.kind === 'file' ? item.getAsFile() : null)
    if (file && (file.type.startsWith('image/') || file.type === '')) return file
  }
  return null
}
