import { TUNING } from '#shared/config/tuning'
/** Image formats recognised by their magic bytes (the Content-Type and the file name are never trusted). */
export type ImageFormat = 'jpeg' | 'png' | 'webp' | 'gif' | 'avif'

export interface ImageSize {
  width: number
  height: number
}

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A])
const MIN_HEADER_BYTES = TUNING.serverModulesImagesImageFormat.MIN_HEADER_BYTES

function readAscii(data: Buffer, start: number, end: number): string {
  return data.toString('ascii', start, end)
}

export function detectImageFormat(data: Buffer): ImageFormat | null {
  if (data.length < MIN_HEADER_BYTES) return null
  if (data[0] === 0xFF && data[1] === 0xD8 && data[2] === 0xFF) return 'jpeg'
  if (data.subarray(0, 8).equals(PNG_SIGNATURE)) return 'png'
  if (readAscii(data, 0, 4) === 'RIFF' && readAscii(data, 8, 12) === 'WEBP') return 'webp'
  const gifHeader = readAscii(data, 0, 6)
  if (gifHeader === 'GIF87a' || gifHeader === 'GIF89a') return 'gif'
  const brand = readAscii(data, 8, 12)
  return readAscii(data, 4, 8) === 'ftyp' && (brand === 'avif' || brand === 'avis') ? 'avif' : null
}

function readLossySize(data: Buffer): ImageSize | null {
  if (data[23] !== 0x9D || data[24] !== 0x01 || data[25] !== 0x2A) return null
  return { width: data.readUInt16LE(26) & 0x3FFF, height: data.readUInt16LE(28) & 0x3FFF }
}

function readLosslessSize(data: Buffer): ImageSize | null {
  if (data[20] !== 0x2F) return null
  const bits = data.readUInt32LE(21)
  return { width: (bits & 0x3FFF) + 1, height: ((bits >> 14) & 0x3FFF) + 1 }
}

function readExtendedSize(data: Buffer): ImageSize {
  return {
    width: 1 + (data[24]! | (data[25]! << 8) | (data[26]! << 16)),
    height: 1 + (data[27]! | (data[28]! << 8) | (data[29]! << 16)),
  }
}

/** A WebP's size without decoding it (used to validate objects read back from storage). */
export function readWebpSize(data: Buffer): ImageSize | null {
  if (detectImageFormat(data) !== 'webp' || data.length < 30) return null
  const chunk = readAscii(data, 12, 16)
  if (chunk === 'VP8 ') return readLossySize(data)
  if (chunk === 'VP8L') return readLosslessSize(data)
  return chunk === 'VP8X' ? readExtendedSize(data) : null
}
