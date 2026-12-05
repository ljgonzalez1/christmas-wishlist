import { TUNING } from '#shared/config/tuning'
import { createReadStream } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { createInterface } from 'node:readline'
import { Readable } from 'node:stream'
import { promisify } from 'node:util'
import { gunzip } from 'node:zlib'
import type { ProblemLogView } from '#shared/contracts/admin'
import { LOG_FILE_NAME, listLogFiles, type LogFileEntry } from '#server/core/logging/log-file'

/**
 * The log lines of one problem, for its window in Administration → System: every line that names the problem's
 * fingerprint, with a few lines before (what led to it) and after, the newest MAX_ENTRIES occurrences. The current
 * file is read as a stream; the newest archives only when it holds fewer occurrences. Nothing is loaded whole
 * except an archive (at most LOG_CHUNK_MB once decompressed).
 */
const MAX_ENTRIES = TUNING.serverModulesLogsProblemLogReader.MAX_ENTRIES
const LINES_BEFORE = TUNING.serverModulesLogsProblemLogReader.LINES_BEFORE
const LINES_AFTER = TUNING.serverModulesLogsProblemLogReader.LINES_AFTER
const MAX_ARCHIVES = TUNING.serverModulesLogsProblemLogReader.MAX_ARCHIVES
const MAX_LINE_LENGTH = TUNING.serverModulesLogsProblemLogReader.MAX_LINE_LENGTH
const TAR_HEADER_BYTES = 512
const decompress = promisify(gunzip)

interface OpenEntry {
  lines: string[]
  missingAfter: number
}

function shorten(line: string): string {
  return line.length > MAX_LINE_LENGTH ? `${line.slice(0, MAX_LINE_LENGTH)}…` : line
}

/** Scans the lines in order; keeps the last `limit` occurrences with their context. */
async function collectEntries(lines: AsyncIterable<string>, fingerprint: string, limit: number): Promise<string[][]> {
  const entries: string[][] = []
  const before: string[] = []
  const open: OpenEntry[] = []
  for await (const raw of lines) {
    const line = shorten(raw)
    for (const entry of open) {
      if (entry.missingAfter > 0) {
        entry.lines.push(line)
        entry.missingAfter--
      }
    }
    while (open.length && open[0]!.missingAfter === 0) open.shift()
    if (line.includes(fingerprint)) {
      const entry = { lines: [...before, line], missingAfter: LINES_AFTER }
      entries.push(entry.lines)
      open.push(entry)
      if (entries.length > limit) entries.shift()
      before.length = 0
    }
    else {
      before.push(line)
      if (before.length > LINES_BEFORE) before.shift()
    }
  }
  return entries
}

async function* readCurrentLines(file: LogFileEntry): AsyncIterable<string> {
  const reader = createInterface({ input: createReadStream(file.path, { encoding: 'utf8', highWaterMark: 64 * 1024 }), crlfDelay: Infinity })
  try {
    for await (const line of reader) yield line
  }
  finally {
    reader.close()
  }
}

/** The single file inside one of the log's own archives (see tar-archive): header, then `size` bytes. */
async function* readArchiveLines(file: LogFileEntry): AsyncIterable<string> {
  const tar = await decompress(await readFile(file.path))
  const size = Number.parseInt(tar.toString('ascii', 124, 135).replace(/\0/g, '').trim(), 8)
  if (!Number.isFinite(size) || size <= 0) return
  const content = tar.subarray(TAR_HEADER_BYTES, TAR_HEADER_BYTES + size)
  const reader = createInterface({ input: Readable.from([content.toString('utf8')]), crlfDelay: Infinity })
  for await (const line of reader) yield line
}

export async function readProblemLog(fingerprint: string): Promise<ProblemLogView> {
  const files = await listLogFiles()
  const current = files.find(file => file.name === LOG_FILE_NAME)
  const archives = files.filter(file => file.name !== LOG_FILE_NAME).slice(0, MAX_ARCHIVES)
  const read: string[] = []
  // Newest first: the current file, then each archive until there are enough occurrences
  const found: string[][][] = []
  let total = 0
  for (const file of current ? [current, ...archives] : archives) {
    if (total >= MAX_ENTRIES) break
    const entries = await collectEntries(file === current ? readCurrentLines(file) : readArchiveLines(file), fingerprint, MAX_ENTRIES - total).catch(() => [])
    read.push(file.name)
    found.unshift(entries)
    total += entries.length
  }
  const entries = found.flat()
  return {
    entries: entries.map(lines => ({ lines })),
    files: read,
    isComplete: files.length <= read.length,
  }
}
