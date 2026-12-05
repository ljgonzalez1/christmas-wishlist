import { appendFile, mkdir, open, readdir, rename, stat, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { gzip } from 'node:zlib'
import { LOG_ARCHIVE_NAME_PATTERN as ARCHIVE_NAME_PATTERN, LOG_CURRENT_FILE as LOG_FILE_NAME } from '#shared/constants/log-files'
import { createSingleFileTar } from './tar-archive'

const compress = promisify(gzip)

/**
 * The rolling log file, written by the app itself. LOG_DIR/lista.log never grows past LOG_FILE_MAX_MB: its oldest
 * LOG_CHUNK_MB are cut at a line boundary into LOG_DIR/archive/lista-<UTC stamp>.tar.gz (at most LOG_ARCHIVES kept).
 * Writes are buffered and flushed every half second. If the folder is not writable, logging stays on stdout.
 */
export { LOG_CURRENT_FILE as LOG_FILE_NAME, LOG_ARCHIVE_NAME_PATTERN as ARCHIVE_NAME_PATTERN } from '#shared/constants/log-files'

export interface LogFileOptions {
  directory: string
  maxMegabytes: number
  chunkMegabytes: number
  archives: number
}

export interface LogFileEntry {
  name: string
  size: number
  modifiedAt: Date
  path: string
}

let options: LogFileOptions | null = null
let pendingLines: string[] = []
let flushing = false
let flushTimer: NodeJS.Timeout | null = null
let writable = true

function formatUtcStamp(date = new Date()): string {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
}

async function readFilePart(file: string, length: number, position: number): Promise<Buffer> {
  const buffer = Buffer.alloc(length)
  const handle = await open(file, 'r')
  try {
    await handle.read(buffer, 0, length, position)
  }
  finally {
    await handle.close()
  }
  return buffer
}

async function findFreeArchiveName(archiveDirectory: string, stamp: string): Promise<string> {
  let name = `lista-${stamp}.tar.gz`
  for (let suffix = 1; await stat(join(archiveDirectory, name)).catch(() => null); suffix++) name = `lista-${stamp}-${suffix}.tar.gz`
  return name
}

async function pruneArchives(settings: LogFileOptions): Promise<void> {
  const archiveDirectory = join(settings.directory, 'archive')
  const names = (await readdir(archiveDirectory).catch(() => [] as string[])).filter(name => ARCHIVE_NAME_PATTERN.test(name)).sort()
  for (const name of names.slice(0, Math.max(0, names.length - settings.archives))) await unlink(join(archiveDirectory, name)).catch(() => {})
}

/** Moves the oldest chunk of the file into a compressed archive; returns the new size. */
async function archiveOldestChunk(settings: LogFileOptions, file: string, size: number): Promise<number> {
  const chunkBytes = Math.min(settings.chunkMegabytes, settings.maxMegabytes) * 1024 * 1024
  const head = await readFilePart(file, chunkBytes, 0)
  const cut = head.lastIndexOf(0x0A) + 1 || chunkBytes
  const stamp = formatUtcStamp()
  const archiveDirectory = join(settings.directory, 'archive')
  await mkdir(archiveDirectory, { recursive: true })
  const archiveName = await findFreeArchiveName(archiveDirectory, stamp)
  // Compressed on the thread pool: a chunk of several MB never blocks the requests
  await writeFile(join(archiveDirectory, archiveName), await compress(createSingleFileTar(`lista-${stamp}.log`, head.subarray(0, cut)), { level: 9 }))
  const remainder = await readFilePart(file, Math.max(0, size - cut), cut)
  await writeFile(`${file}.tmp`, remainder)
  await rename(`${file}.tmp`, file)
  await pruneArchives(settings)
  return remainder.length
}

async function rotateIfNeeded(settings: LogFileOptions): Promise<void> {
  const file = join(settings.directory, LOG_FILE_NAME)
  let size = (await stat(file).catch(() => null))?.size ?? 0
  while (size > settings.maxMegabytes * 1024 * 1024) size = await archiveOldestChunk(settings, file, size)
}

export async function flushLogFile(): Promise<void> {
  if (!options || !writable || flushing || !pendingLines.length) return
  flushing = true
  const batch = pendingLines
  pendingLines = []
  try {
    await appendFile(join(options.directory, LOG_FILE_NAME), `${batch.join('\n')}\n`)
    await rotateIfNeeded(options)
  }
  catch (error) {
    writable = false
    process.stderr.write(`[log] cannot write ${options.directory}: ${(error as Error).message} — logging to stdout only\n`)
  }
  finally {
    flushing = false
  }
}

/** Queues one line for the file (no-op until the file was opened). */
export function appendLogLine(line: string): void {
  if (!options || !writable) return
  pendingLines.push(line.length > 20_000 ? `${line.slice(0, 20_000)}…` : line)
  if (pendingLines.length > 5000) void flushLogFile()
}

export async function openLogFile(settings: LogFileOptions): Promise<void> {
  try {
    await mkdir(join(settings.directory, 'archive'), { recursive: true })
  }
  catch (error) {
    process.stderr.write(`[log] cannot create ${settings.directory}: ${(error as Error).message} — logging to stdout only\n`)
    return
  }
  options = settings
  flushTimer ??= setInterval(() => void flushLogFile(), 500)
  flushTimer.unref()
}

export async function closeLogFile(): Promise<void> {
  if (flushTimer) clearInterval(flushTimer)
  flushTimer = null
  await flushLogFile()
}

async function describeFile(path: string, name: string): Promise<LogFileEntry | null> {
  const info = await stat(path).catch(() => null)
  return info ? { name, size: info.size, modifiedAt: info.mtime, path } : null
}

/** Current file and archives, newest first. */
export async function listLogFiles(): Promise<LogFileEntry[]> {
  if (!options) return []
  await flushLogFile()
  const archiveDirectory = join(options.directory, 'archive')
  const archiveNames = (await readdir(archiveDirectory).catch(() => [] as string[])).filter(name => ARCHIVE_NAME_PATTERN.test(name)).sort().reverse()
  const entries = await Promise.all([
    describeFile(join(options.directory, LOG_FILE_NAME), LOG_FILE_NAME),
    ...archiveNames.map(name => describeFile(join(archiveDirectory, name), name)),
  ])
  return entries.filter((entry): entry is LogFileEntry => entry !== null)
}

export function getLogDirectory(): string | null {
  return options?.directory ?? null
}
