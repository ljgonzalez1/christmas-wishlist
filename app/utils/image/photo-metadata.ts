import type { PhotoMetadata } from '#shared/validation/photo'
import type { ExifSummary } from './exif-reader'
import type { SourceArea } from './image-preparation'

export type PhotoSource = 'upload' | 'camera' | 'paste' | 'drop'
export type QuarterRotation = 0 | 90 | 180 | 270

export interface PhotoCrop {
  area: SourceArea
  /** "original", "1:1", "4:3"… */
  aspect: string
  rotation: QuarterRotation
}

/** What is known of the picked photo (16.13.1: named instead of five positional values). */
export interface PhotoOrigin {
  original: File
  exif: ExifSummary
  source: PhotoSource
  /** Null: sent as it came (the profile photo) */
  crop: PhotoCrop | null
  /** The decoded size, when it was decoded */
  originalSize: { width: number, height: number } | null
}

/** How a photo was obtained and cropped, sent along with it (never GPS; the uploaded file has no EXIF). */
export function buildPhotoMetadata({ original, exif, source, crop, originalSize }: PhotoOrigin): PhotoMetadata {
  return {
    source,
    crop: crop ? { x: crop.area.left, y: crop.area.top, width: crop.area.width, height: crop.area.height, aspect: crop.aspect, rotation: crop.rotation } : null,
    original: {
      type: original.type || null,
      bytes: original.size,
      width: originalSize?.width ?? null,
      height: originalSize?.height ?? null,
      lastModified: original.lastModified || null,
      takenAt: exif.takenAt,
      camera: exif.camera,
    },
  }
}
