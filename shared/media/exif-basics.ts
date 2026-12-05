/**
 * When and with what a photo was taken, from its EXIF block (16.13.1: one parser for the browser, which reads it
 * before re-encoding strips it, and for the server; each side only finds where the block starts). Only the make,
 * the model and the two dates are read: location tags and everything else are skipped on purpose.
 */
export const EXIF_TAGS = { make: 0x010F, model: 0x0110, dateTime: 0x0132, dateTimeOriginal: 0x9003, exifDirectory: 0x8769 } as const

const ASCII_TYPE = 2
const ENTRY_BYTES = 12
const MAX_ENTRIES = 200
const MAX_TEXT_BYTES = 64
const MAX_CAMERA_LENGTH = 80
/** The main directory and the Exif one below it (where the dates live) */
const MAX_DEPTH = 1
const TEXT_TAGS: ReadonlySet<number> = new Set([EXIF_TAGS.make, EXIF_TAGS.model, EXIF_TAGS.dateTime, EXIF_TAGS.dateTimeOriginal])
const EXIF_DATE_PATTERN = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})/
const EARLIEST_YEAR = 1990

export interface ExifTexts {
  /** "YYYY:MM:DD hh:mm:ss", only when it is a real date */
  takenAt: string | null
  camera: string | null
}

/** Reads inside one TIFF structure (either byte order); anything outside the bytes reads as 0 or empty. */
class TiffView {
  constructor(private readonly bytes: Uint8Array, private readonly start: number, private readonly isLittleEndian: boolean) {}

  readUint16(offset: number): number {
    const at = this.start + offset
    if (offset < 0 || at + 2 > this.bytes.length) return 0
    const [first, second] = [this.bytes[at]!, this.bytes[at + 1]!]
    return this.isLittleEndian ? first | second << 8 : first << 8 | second
  }

  readUint32(offset: number): number {
    const [low, high] = this.isLittleEndian ? [this.readUint16(offset), this.readUint16(offset + 2)] : [this.readUint16(offset + 2), this.readUint16(offset)]
    return (high * 0x10000 + low) >>> 0
  }

  readText(offset: number, length: number): string {
    let text = ''
    for (let index = 0; index < length; index++) {
      const at = this.start + offset + index
      const code = offset >= 0 && at < this.bytes.length ? this.bytes[at]! : 0
      if (!code) break
      text += String.fromCharCode(code)
    }
    return text.trim()
  }
}

function readDirectory(view: TiffView, offset: number, depth: number, found: Map<number, string>): void {
  if (depth > MAX_DEPTH || offset <= 0) return
  const entryCount = Math.min(view.readUint16(offset), MAX_ENTRIES)
  for (let index = 0; index < entryCount; index++) {
    const entry = offset + 2 + index * ENTRY_BYTES
    const tag = view.readUint16(entry)
    if (TEXT_TAGS.has(tag) && view.readUint16(entry + 2) === ASCII_TYPE) {
      const count = view.readUint32(entry + 4)
      found.set(tag, view.readText(count <= 4 ? entry + 8 : view.readUint32(entry + 8), Math.min(count, MAX_TEXT_BYTES)))
    }
    else if (tag === EXIF_TAGS.exifDirectory) {
      readDirectory(view, view.readUint32(entry + 8), depth + 1, found)
    }
  }
}

/** The text tags of the TIFF structure starting at `tiffStart` (its "II"/"MM" mark). */
export function readExifTexts(bytes: Uint8Array, tiffStart: number): Map<number, string> {
  const found = new Map<number, string>()
  if (tiffStart < 0 || tiffStart + 8 > bytes.length) return found
  const order = String.fromCharCode(bytes[tiffStart]!, bytes[tiffStart + 1]!)
  if (order !== 'II' && order !== 'MM') return found
  const view = new TiffView(bytes, tiffStart, order === 'II')
  readDirectory(view, view.readUint32(4), 0, found)
  return found
}

/** An EXIF date as an instant, or null — 16.13.1: "2026:02:31 10:00:00" is refused instead of becoming 3 March. */
export function parseExifDateTime(raw: string | undefined): Date | null {
  const match = raw ? EXIF_DATE_PATTERN.exec(raw) : null
  if (!match) return null
  const [year, month, day, hour, minute, second] = match.slice(1).map(Number) as [number, number, number, number, number, number]
  const date = new Date(Date.UTC(year, month - 1, day, hour, minute, second))
  const isExact = date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
    && date.getUTCHours() === hour && date.getUTCMinutes() === minute && date.getUTCSeconds() === second
  return isExact && year > EARLIEST_YEAR ? date : null
}

/** "Canon EOS R6", not "Canon Canon EOS R6"; never markup. */
export function describeCamera(make: string, model: string): string | null {
  const camera = (model.toLowerCase().startsWith(make.toLowerCase()) ? model : `${make} ${model}`).replace(/[<>]/g, '').trim()
  return camera.slice(0, MAX_CAMERA_LENGTH) || null
}

export function summarizeExifTexts(found: Map<number, string>): ExifTexts {
  const takenAt = found.get(EXIF_TAGS.dateTimeOriginal) || found.get(EXIF_TAGS.dateTime) || ''
  return {
    takenAt: parseExifDateTime(takenAt) ? takenAt.slice(0, 19) : null,
    camera: describeCamera(found.get(EXIF_TAGS.make) ?? '', found.get(EXIF_TAGS.model) ?? ''),
  }
}
