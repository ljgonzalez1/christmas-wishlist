import { TUNING } from '#shared/config/tuning'

export type ImageKind = 'jpeg' | 'png' | 'webp' | 'gif' | 'avif' | 'heic' | 'bmp'

const HEADER_BYTES = TUNING.appUtilsImageImageSniffing.HEADER_BYTES
const HEIC_BRANDS = /^(heic|heix|hevc|mif1|msf1)$/

function readAscii(bytes: Uint8Array, start: number, end: number): string {
  return String.fromCharCode(...bytes.slice(start, end))
}

function detectIsoMediaKind(bytes: Uint8Array): ImageKind | null {
  if (readAscii(bytes, 4, 8) !== 'ftyp') return null
  const brand = readAscii(bytes, 8, 12)
  if (brand === 'avif' || brand === 'avis') return 'avif'
  return HEIC_BRANDS.test(brand) ? 'heic' : null
}

/** The real format from the file's "magic bytes" (the extension and declared type are not trusted). */
export async function detectImageKind(blob: Blob): Promise<ImageKind | null> {
  const bytes = new Uint8Array(await blob.slice(0, HEADER_BYTES).arrayBuffer())
  if (bytes.length < 12) return null
  if (bytes[0] === 0xFF && bytes[1] === 0xD8 && bytes[2] === 0xFF) return 'jpeg'
  if (bytes[0] === 0x89 && readAscii(bytes, 1, 4) === 'PNG') return 'png'
  if (readAscii(bytes, 0, 4) === 'RIFF' && readAscii(bytes, 8, 12) === 'WEBP') return 'webp'
  if (readAscii(bytes, 0, 4) === 'GIF8') return 'gif'
  if (bytes[0] === 0x42 && bytes[1] === 0x4D) return 'bmp'
  return detectIsoMediaKind(bytes)
}
