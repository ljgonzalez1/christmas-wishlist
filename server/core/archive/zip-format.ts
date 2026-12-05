/**
 * The ZIP container (PKWARE APPNOTE 6.3), the parts the backups use (16.7.0): stored or deflated entries, UTF-8
 * names and ZIP64 for archives, entries or offsets past 4 GiB. Shared by the writer and the reader.
 */
export const SIGNATURE = {
  localHeader: 0x04034B50,
  centralHeader: 0x02014B50,
  endOfCentral: 0x06054B50,
  zip64EndOfCentral: 0x06064B50,
  zip64Locator: 0x07064B50,
} as const

export const METHOD_STORED = 0
export const METHOD_DEFLATED = 8
export const FLAG_UTF8 = 0x0800
export const VERSION_DEFAULT = 20
export const VERSION_ZIP64 = 45
/** Made by: Unix (3), spec 4.5 */
export const VERSION_MADE_BY = (3 << 8) | VERSION_ZIP64
export const ZIP64_EXTRA_ID = 0x0001
export const MAX_32 = 0xFFFFFFFF
export const MAX_16 = 0xFFFF
export const LOCAL_HEADER_BYTES = 30
export const CENTRAL_HEADER_BYTES = 46
export const END_OF_CENTRAL_BYTES = 22
export const ZIP64_END_BYTES = 56
export const ZIP64_LOCATOR_BYTES = 20
/** Regular file, rw-r--r-- (Unix mode in the high half of the external attributes) */
export const FILE_ATTRIBUTES = (0o100644 << 16) >>> 0

export interface ZipEntry {
  name: string
  method: number
  crc: number
  compressedSize: number
  size: number
  localOffset: number
  modifiedAt: Date
}

/** MS-DOS time and date (local fields, 2-second steps), as ZIP stores them. */
export function encodeDosDateTime(date: Date): { time: number, date: number } {
  const year = Math.min(Math.max(date.getUTCFullYear(), 1980), 2107)
  return {
    time: (date.getUTCHours() << 11) | (date.getUTCMinutes() << 5) | Math.floor(date.getUTCSeconds() / 2),
    date: ((year - 1980) << 9) | ((date.getUTCMonth() + 1) << 5) | date.getUTCDate(),
  }
}

export function decodeDosDateTime(time: number, date: number): Date {
  return new Date(Date.UTC(((date >> 9) & 0x7F) + 1980, ((date >> 5) & 0x0F) - 1, date & 0x1F, (time >> 11) & 0x1F, (time >> 5) & 0x3F, (time & 0x1F) * 2))
}

/** A 64-bit little-endian field that must stay a safe JavaScript integer. */
export function readSafeUint64(buffer: Buffer, offset: number): number {
  const value = buffer.readBigUInt64LE(offset)
  if (value > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('ZIP field too large')
  return Number(value)
}

/** The ZIP64 extra field (sizes and offset that did not fit in 32 bits, in the order the format gives them). */
export function buildZip64Extra(values: number[]): Buffer {
  const extra = Buffer.alloc(4 + values.length * 8)
  extra.writeUInt16LE(ZIP64_EXTRA_ID, 0)
  extra.writeUInt16LE(values.length * 8, 2)
  values.forEach((value, index) => extra.writeBigUInt64LE(BigInt(value), 4 + index * 8))
  return extra
}

/** The ZIP64 values of an extra-field block (empty when there is none). */
export function readZip64Extra(extra: Buffer): number[] {
  let offset = 0
  while (offset + 4 <= extra.length) {
    const id = extra.readUInt16LE(offset)
    const length = extra.readUInt16LE(offset + 2)
    if (id === ZIP64_EXTRA_ID) {
      const values: number[] = []
      for (let at = offset + 4; at + 8 <= offset + 4 + length && at + 8 <= extra.length; at += 8) values.push(readSafeUint64(extra, at))
      return values
    }
    offset += 4 + length
  }
  return []
}
