import { createReadStream } from 'node:fs'
import { open, stat, type FileHandle } from 'node:fs/promises'
import { Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { crc32, createDeflateRaw, deflateRawSync } from 'node:zlib'
import {
  buildZip64Extra, CENTRAL_HEADER_BYTES, encodeDosDateTime, END_OF_CENTRAL_BYTES, FILE_ATTRIBUTES, FLAG_UTF8, LOCAL_HEADER_BYTES, MAX_16, MAX_32,
  METHOD_DEFLATED, SIGNATURE, VERSION_DEFAULT, VERSION_MADE_BY, VERSION_ZIP64, ZIP64_END_BYTES, ZIP64_LOCATOR_BYTES, type ZipEntry,
} from './zip-format'

/**
 * Writes a ZIP file entry by entry (16.7.0): every entry deflated at level 9, its CRC-32 computed while it is read,
 * its header completed in place once its sizes are known (no data descriptors: every reader understands the file).
 * ZIP64 is used only where a size, an offset or the number of entries needs it.
 */
const COMPRESSION_LEVEL = 9
/** Above this an entry's local header reserves ZIP64 sizes (deflate may grow incompressible data a little) */
const ZIP64_ENTRY_THRESHOLD = MAX_32 - 64 * 1024 * 1024

export interface ZipWriter {
  addFile: (name: string, path: string, onProgress?: (bytes: number) => void) => Promise<ZipEntry>
  addBuffer: (name: string, data: Buffer, modifiedAt?: Date) => Promise<ZipEntry>
  finish: () => Promise<{ bytes: number, entries: number }>
  abort: () => Promise<void>
}

function buildLocalHeader(name: Buffer, modifiedAt: Date, isZip64: boolean): Buffer {
  const extra = isZip64 ? buildZip64Extra([0, 0]) : Buffer.alloc(0)
  const header = Buffer.alloc(LOCAL_HEADER_BYTES)
  const { time, date } = encodeDosDateTime(modifiedAt)
  header.writeUInt32LE(SIGNATURE.localHeader, 0)
  header.writeUInt16LE(isZip64 ? VERSION_ZIP64 : VERSION_DEFAULT, 4)
  header.writeUInt16LE(FLAG_UTF8, 6)
  header.writeUInt16LE(METHOD_DEFLATED, 8)
  header.writeUInt16LE(time, 10)
  header.writeUInt16LE(date, 12)
  header.writeUInt32LE(isZip64 ? MAX_32 : 0, 18)
  header.writeUInt32LE(isZip64 ? MAX_32 : 0, 22)
  header.writeUInt16LE(name.length, 26)
  header.writeUInt16LE(extra.length, 28)
  return Buffer.concat([header, name, extra])
}

function buildCentralHeader(entry: ZipEntry): Buffer {
  const name = Buffer.from(entry.name, 'utf8')
  const overflow = [entry.size >= MAX_32 ? entry.size : null, entry.compressedSize >= MAX_32 ? entry.compressedSize : null, entry.localOffset >= MAX_32 ? entry.localOffset : null]
  const values = overflow.filter((value): value is number => value !== null)
  const extra = values.length ? buildZip64Extra(values) : Buffer.alloc(0)
  const header = Buffer.alloc(CENTRAL_HEADER_BYTES)
  const { time, date } = encodeDosDateTime(entry.modifiedAt)
  header.writeUInt32LE(SIGNATURE.centralHeader, 0)
  header.writeUInt16LE(VERSION_MADE_BY, 4)
  header.writeUInt16LE(values.length ? VERSION_ZIP64 : VERSION_DEFAULT, 6)
  header.writeUInt16LE(FLAG_UTF8, 8)
  header.writeUInt16LE(entry.method, 10)
  header.writeUInt16LE(time, 12)
  header.writeUInt16LE(date, 14)
  header.writeUInt32LE(entry.crc >>> 0, 16)
  header.writeUInt32LE(Math.min(entry.compressedSize, MAX_32), 20)
  header.writeUInt32LE(Math.min(entry.size, MAX_32), 24)
  header.writeUInt16LE(name.length, 28)
  header.writeUInt16LE(extra.length, 30)
  header.writeUInt32LE(FILE_ATTRIBUTES, 38)
  header.writeUInt32LE(Math.min(entry.localOffset, MAX_32), 42)
  return Buffer.concat([header, name, extra])
}

function buildEnd(entries: number, centralOffset: number, centralBytes: number): Buffer {
  const needsZip64 = entries >= MAX_16 || centralOffset >= MAX_32 || centralBytes >= MAX_32
  const parts: Buffer[] = []
  if (needsZip64) {
    const zip64 = Buffer.alloc(ZIP64_END_BYTES)
    zip64.writeUInt32LE(SIGNATURE.zip64EndOfCentral, 0)
    zip64.writeBigUInt64LE(BigInt(ZIP64_END_BYTES - 12), 4)
    zip64.writeUInt16LE(VERSION_MADE_BY, 12)
    zip64.writeUInt16LE(VERSION_ZIP64, 14)
    zip64.writeBigUInt64LE(BigInt(entries), 24)
    zip64.writeBigUInt64LE(BigInt(entries), 32)
    zip64.writeBigUInt64LE(BigInt(centralBytes), 40)
    zip64.writeBigUInt64LE(BigInt(centralOffset), 48)
    const locator = Buffer.alloc(ZIP64_LOCATOR_BYTES)
    locator.writeUInt32LE(SIGNATURE.zip64Locator, 0)
    locator.writeBigUInt64LE(BigInt(centralOffset + centralBytes), 8)
    locator.writeUInt32LE(1, 16)
    parts.push(zip64, locator)
  }
  const end = Buffer.alloc(END_OF_CENTRAL_BYTES)
  end.writeUInt32LE(SIGNATURE.endOfCentral, 0)
  end.writeUInt16LE(Math.min(entries, MAX_16), 8)
  end.writeUInt16LE(Math.min(entries, MAX_16), 10)
  end.writeUInt32LE(Math.min(centralBytes, MAX_32), 12)
  end.writeUInt32LE(Math.min(centralOffset, MAX_32), 16)
  parts.push(end)
  return Buffer.concat(parts)
}

/** Fills in the CRC and the sizes of an entry whose data is now written. */
async function completeLocalHeader(handle: FileHandle, entry: ZipEntry, nameBytes: number, isZip64: boolean): Promise<void> {
  const crc = Buffer.alloc(4)
  crc.writeUInt32LE(entry.crc >>> 0, 0)
  await handle.write(crc, 0, 4, entry.localOffset + 14)
  if (isZip64) {
    const sizes = Buffer.alloc(16)
    sizes.writeBigUInt64LE(BigInt(entry.size), 0)
    sizes.writeBigUInt64LE(BigInt(entry.compressedSize), 8)
    await handle.write(sizes, 0, 16, entry.localOffset + LOCAL_HEADER_BYTES + nameBytes + 4)
    return
  }
  if (entry.compressedSize >= MAX_32 || entry.size >= MAX_32) throw new Error('ZIP entry grew past its reserved size')
  const sizes = Buffer.alloc(8)
  sizes.writeUInt32LE(entry.compressedSize, 0)
  sizes.writeUInt32LE(entry.size, 4)
  await handle.write(sizes, 0, 8, entry.localOffset + 18)
}

export async function createZipWriter(path: string): Promise<ZipWriter> {
  const handle = await open(path, 'w', 0o600)
  const entries: ZipEntry[] = []
  let position = 0
  let isClosed = false

  const writeAt = async (data: Buffer): Promise<void> => {
    await handle.write(data, 0, data.length, position)
    position += data.length
  }

  const startEntry = async (name: string, modifiedAt: Date, expectedSize: number): Promise<{ entry: ZipEntry, nameBytes: number, isZip64: boolean }> => {
    if (isClosed) throw new Error('ZIP writer closed')
    const nameBuffer = Buffer.from(name, 'utf8')
    const isZip64 = expectedSize >= ZIP64_ENTRY_THRESHOLD
    const entry: ZipEntry = { name, method: METHOD_DEFLATED, crc: 0, compressedSize: 0, size: 0, localOffset: position, modifiedAt }
    await writeAt(buildLocalHeader(nameBuffer, modifiedAt, isZip64))
    return { entry, nameBytes: nameBuffer.length, isZip64 }
  }

  return {
    async addFile(name, filePath, onProgress) {
      const info = await stat(filePath)
      const { entry, nameBytes, isZip64 } = await startEntry(name, info.mtime, info.size)
      const counter = new Transform({
        transform(chunk: Buffer, _encoding, callback) {
          entry.crc = crc32(chunk, entry.crc)
          entry.size += chunk.length
          onProgress?.(chunk.length)
          callback(null, chunk)
        },
      })
      await pipeline(createReadStream(filePath), counter, createDeflateRaw({ level: COMPRESSION_LEVEL }), async (source: AsyncIterable<Buffer>) => {
        for await (const chunk of source) {
          await writeAt(chunk)
          entry.compressedSize += chunk.length
        }
      })
      await completeLocalHeader(handle, entry, nameBytes, isZip64)
      entries.push(entry)
      return entry
    },
    async addBuffer(name, data, modifiedAt = new Date()) {
      const { entry, nameBytes, isZip64 } = await startEntry(name, modifiedAt, data.length)
      const compressed = deflateRawSync(data, { level: COMPRESSION_LEVEL })
      await writeAt(compressed)
      Object.assign(entry, { crc: crc32(data), size: data.length, compressedSize: compressed.length })
      await completeLocalHeader(handle, entry, nameBytes, isZip64)
      entries.push(entry)
      return entry
    },
    async finish() {
      const centralOffset = position
      for (const entry of entries) await writeAt(buildCentralHeader(entry))
      await writeAt(buildEnd(entries.length, centralOffset, position - centralOffset))
      await handle.sync()
      await handle.close()
      isClosed = true
      return { bytes: position, entries: entries.length }
    },
    async abort() {
      if (isClosed) return
      isClosed = true
      await handle.close().catch(() => {})
    },
  }
}
