import { parseExifDateTime, readExifTexts, summarizeExifTexts } from '#shared/media/exif-basics'

/**
 * When and with what a photo was taken (location tags are never read). The parsing is shared with the browser
 * (shared/media/exif-basics, 16.13.1); here the block comes from the image library, with or without "Exif\0\0".
 */
export interface ExifBasics {
  takenAt: Date | null
  camera: string | null
}

const EXIF_HEADER_BYTES = 6
const NO_EXIF: ExifBasics = { takenAt: null, camera: null }

export function readExifBasics(exif: Buffer | undefined): ExifBasics {
  if (!exif || exif.length < 14) return NO_EXIF
  const tiffStart = exif.toString('ascii', 0, 4) === 'Exif' ? EXIF_HEADER_BYTES : 0
  const texts = summarizeExifTexts(readExifTexts(exif, tiffStart))
  return { takenAt: parseExifDateTime(texts.takenAt ?? undefined), camera: texts.camera }
}
