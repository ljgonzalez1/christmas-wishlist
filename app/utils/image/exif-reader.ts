import { TUNING } from '#shared/config/tuning'
import { readExifTexts, summarizeExifTexts, type ExifTexts } from '#shared/media/exif-basics'

/**
 * Capture date and camera from a JPEG's EXIF, read before re-encoding (which strips EXIF). Only these two fields
 * are read: GPS and everything else are ignored on purpose. The parsing itself is shared with the server
 * (shared/media/exif-basics); here the JPEG's EXIF segment is found.
 */
export type ExifSummary = ExifTexts

const SCANNED_BYTES = TUNING.appUtilsImageExifReader.SCANNED_BYTES
const JPEG_START = 0xFFD8
const APP1_MARKER = 0xFFE1
const EXIF_SIGNATURE = 0x45786966
/** Marker (2), segment length (2) and "Exif\0\0" (6) come before the TIFF structure */
const TIFF_OFFSET_IN_SEGMENT = 10
const NOTHING: ExifSummary = { takenAt: null, camera: null }

export async function readExifSummary(file: Blob): Promise<ExifSummary> {
  try {
    const buffer = await file.slice(0, SCANNED_BYTES).arrayBuffer()
    const view = new DataView(buffer)
    if (view.byteLength < 4 || view.getUint16(0) !== JPEG_START) return NOTHING
    for (let position = 2; position + 8 < view.byteLength;) {
      const marker = view.getUint16(position)
      if (marker === APP1_MARKER && view.getUint32(position + 4) === EXIF_SIGNATURE) {
        return summarizeExifTexts(readExifTexts(new Uint8Array(buffer), position + TIFF_OFFSET_IN_SEGMENT))
      }
      if ((marker & 0xFF00) !== 0xFF00) break
      position += 2 + view.getUint16(position + 2)
    }
  }
  catch {
    // Unreadable or truncated metadata: none
  }
  return NOTHING
}
