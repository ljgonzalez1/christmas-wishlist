import { createReadStream, createWriteStream } from 'node:fs'
import { open, type FileHandle } from 'node:fs/promises'
import { PassThrough, Transform, type Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { crc32, createInflateRaw } from 'node:zlib'
import {
  CENTRAL_HEADER_BYTES, decodeDosDateTime, END_OF_CENTRAL_BYTES, LOCAL_HEADER_BYTES, MAX_16, MAX_32, METHOD_DEFLATED, METHOD_STORED, readSafeUint64,
  readZip64Extra, SIGNATURE, ZIP64_LOCATOR_BYTES, type ZipEntry,
} from './zip-format'

/**
 * Reads a ZIP file (16.7.0) from its central directory: the list of entries, and each entry's bytes inflated and
 * checked (its CRC-32 and its size must be the ones the directory gives, or reading it fails). Only stored and
 * deflated entries; nothing is trusted before it is checked.
 */
const MAX_COMMENT_BYTES = 65_535
const MAX_CENTRAL_DIRECTORY_BYTES = 256 * 1024 * 1024

export class ZipFormatError extends Error {}

export interface ZipArchive {
  entries: ZipEntry[]
  bytes: number
  /** The entry's bytes, inflated and checked as they flow */
  openEntry: (entry: ZipEntry) => Promise<Readable>
  readEntry: (entry: ZipEntry, maxBytes: number) => Promise<Buffer>
  extractEntry: (entry: ZipEntry, path: string, onProgress?: (bytes: number) => void) => Promise<void>
  close: () => Promise<void>
}

async function readAt(handle: FileHandle, position: number, length: number): Promise<Buffer> {
  const buffer = Buffer.alloc(length)
  const { bytesRead } = await handle.read(buffer, 0, length, position)
  if (bytesRead !== length) throw new ZipFormatError('ZIP file truncated')
  return buffer
}

async function findCentralDirectory(handle: FileHandle, fileBytes: number): Promise<{ offset: number, bytes: number, entries: number }> {
  const tailBytes = Math.min(fileBytes, END_OF_CENTRAL_BYTES + MAX_COMMENT_BYTES)
  const tail = await readAt(handle, fileBytes - tailBytes, tailBytes)
  let at = tail.length - END_OF_CENTRAL_BYTES
  while (at >= 0 && tail.readUInt32LE(at) !== SIGNATURE.endOfCentral) at--
  if (at < 0) throw new ZipFormatError('Not a ZIP file (no end of central directory)')
  const endOffset = fileBytes - tailBytes + at
  let entries = tail.readUInt16LE(at + 10)
  let bytes = tail.readUInt32LE(at + 12)
  let offset = tail.readUInt32LE(at + 16)
  if (entries === MAX_16 || bytes === MAX_32 || offset === MAX_32) {
    if (endOffset < ZIP64_LOCATOR_BYTES) throw new ZipFormatError('ZIP64 locator missing')
    const locator = await readAt(handle, endOffset - ZIP64_LOCATOR_BYTES, ZIP64_LOCATOR_BYTES)
    if (locator.readUInt32LE(0) !== SIGNATURE.zip64Locator) throw new ZipFormatError('ZIP64 locator missing')
    const zip64 = await readAt(handle, readSafeUint64(locator, 8), 56)
    if (zip64.readUInt32LE(0) !== SIGNATURE.zip64EndOfCentral) throw new ZipFormatError('ZIP64 end of central directory missing')
    entries = readSafeUint64(zip64, 32)
    bytes = readSafeUint64(zip64, 40)
    offset = readSafeUint64(zip64, 48)
  }
  if (bytes > MAX_CENTRAL_DIRECTORY_BYTES || offset + bytes > fileBytes) throw new ZipFormatError('ZIP central directory out of bounds')
  return { offset, bytes, entries }
}

function parseCentralDirectory(directory: Buffer, expectedEntries: number): ZipEntry[] {
  const entries: ZipEntry[] = []
  let at = 0
  while (at + CENTRAL_HEADER_BYTES <= directory.length && entries.length < expectedEntries) {
    if (directory.readUInt32LE(at) !== SIGNATURE.centralHeader) throw new ZipFormatError('ZIP central directory corrupt')
    const nameBytes = directory.readUInt16LE(at + 28)
    const extraBytes = directory.readUInt16LE(at + 30)
    const commentBytes = directory.readUInt16LE(at + 32)
    const start = at + CENTRAL_HEADER_BYTES
    const zip64 = readZip64Extra(directory.subarray(start + nameBytes, start + nameBytes + extraBytes))
    let size = directory.readUInt32LE(at + 24)
    let compressedSize = directory.readUInt32LE(at + 20)
    let localOffset = directory.readUInt32LE(at + 42)
    if (size === MAX_32) size = zip64.shift() ?? size
    if (compressedSize === MAX_32) compressedSize = zip64.shift() ?? compressedSize
    if (localOffset === MAX_32) localOffset = zip64.shift() ?? localOffset
    entries.push({
      name: directory.subarray(start, start + nameBytes).toString('utf8'),
      method: directory.readUInt16LE(at + 10), crc: directory.readUInt32LE(at + 16), compressedSize, size, localOffset,
      modifiedAt: decodeDosDateTime(directory.readUInt16LE(at + 12), directory.readUInt16LE(at + 14)),
    })
    at = start + nameBytes + extraBytes + commentBytes
  }
  if (entries.length !== expectedEntries) throw new ZipFormatError('ZIP central directory incomplete')
  return entries
}

/** Passes the bytes on while checking them against the entry (never more than its size; exact CRC and size). */
function checkEntryBytes(entry: ZipEntry): Transform {
  let crc = 0
  let size = 0
  return new Transform({
    transform(chunk: Buffer, _encoding, callback) {
      size += chunk.length
      if (size > entry.size) return callback(new ZipFormatError(`ZIP entry larger than declared: ${entry.name}`))
      crc = crc32(chunk, crc)
      callback(null, chunk)
    },
    flush(callback) {
      if (size !== entry.size || (crc >>> 0) !== (entry.crc >>> 0)) return callback(new ZipFormatError(`ZIP entry corrupt (CRC or size): ${entry.name}`))
      callback()
    },
  })
}

export async function openZipArchive(path: string): Promise<ZipArchive> {
  const handle = await open(path, 'r')
  try {
    const fileBytes = (await handle.stat()).size
    const directory = await findCentralDirectory(handle, fileBytes)
    const entries = parseCentralDirectory(await readAt(handle, directory.offset, directory.bytes), directory.entries)

    const openEntry = async (entry: ZipEntry): Promise<Readable> => {
      if (entry.method !== METHOD_DEFLATED && entry.method !== METHOD_STORED) throw new ZipFormatError(`Unsupported ZIP method ${entry.method}: ${entry.name}`)
      const header = await readAt(handle, entry.localOffset, LOCAL_HEADER_BYTES)
      if (header.readUInt32LE(0) !== SIGNATURE.localHeader) throw new ZipFormatError(`ZIP local header missing: ${entry.name}`)
      const dataStart = entry.localOffset + LOCAL_HEADER_BYTES + header.readUInt16LE(26) + header.readUInt16LE(28)
      if (dataStart + entry.compressedSize > directory.offset) throw new ZipFormatError(`ZIP entry out of bounds: ${entry.name}`)
      const raw = entry.compressedSize === 0 ? new PassThrough().end() : createReadStream(path, { start: dataStart, end: dataStart + entry.compressedSize - 1 })
      const decoded = entry.method === METHOD_DEFLATED ? raw.pipe(createInflateRaw()) : raw
      const checked = checkEntryBytes(entry)
      raw.on('error', error => checked.destroy(error))
      decoded.on('error', error => checked.destroy(error))
      return decoded.pipe(checked)
    }

    return {
      entries,
      bytes: fileBytes,
      openEntry,
      async readEntry(entry, maxBytes) {
        if (entry.size > maxBytes) throw new ZipFormatError(`ZIP entry too large: ${entry.name}`)
        const chunks: Buffer[] = []
        for await (const chunk of await openEntry(entry)) chunks.push(chunk as Buffer)
        return Buffer.concat(chunks)
      },
      async extractEntry(entry, targetPath, onProgress) {
        const counter = new Transform({
          transform(chunk: Buffer, _encoding, callback) {
            onProgress?.(chunk.length)
            callback(null, chunk)
          },
        })
        await pipeline(await openEntry(entry), counter, createWriteStream(targetPath, { mode: 0o600 }))
      },
      async close() {
        await handle.close().catch(() => {})
      },
    }
  }
  catch (error) {
    await handle.close().catch(() => {})
    throw error
  }
}
