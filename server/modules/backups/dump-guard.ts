import { Transform, type TransformCallback } from 'node:stream'
import { StringDecoder } from 'node:string_decoder'
import type { BackupMigration } from '#shared/domain/backup-archive'

/**
 * A pg_dump script checked line by line on its way to psql (16.7.0). Outside the data of a COPY, no psql
 * meta-command is let through (a backslash line could run a shell command): the dump's own \restrict and
 * \unrestrict are dropped and the whole script runs inside ours instead, so psql itself refuses anything else even
 * if this check missed it. The rows of schema_migrations are collected on the way: what the dump really contains is
 * compared with what its manifest says.
 */
export class DumpRejectedError extends Error {}

const RESTRICT_LINE = /^\\(?:un)?restrict [A-Za-z0-9]{1,128}$/
const COPY_START = /^COPY ([^\s(]+) \(([^)]*)\) FROM stdin;$/
const MIGRATIONS_TABLE = 'public.schema_migrations'
const MAX_PENDING_LINE_BYTES = 512 * 1024 * 1024

export interface DumpGuard {
  stream: Transform
  /** schema_migrations as the dump holds it (complete once the stream ended) */
  readMigrations: () => BackupMigration[]
  readBytes: () => number
}

/** Decodes one COPY text field (enough for the migration names and checksums: plain text, no tabs). */
function decodeCopyField(field: string): string {
  return field.replace(/\\(.)/g, (_match, character: string) => (character === 't' ? '\t' : character === 'n' ? '\n' : character))
}

export function createDumpGuard(restrictKey: string, onBytes?: (bytes: number) => void): DumpGuard {
  const decoder = new StringDecoder('utf8')
  let pending = ''
  let copyTable: string | null = null
  let migrationColumns: string[] = []
  const migrations: BackupMigration[] = []
  let bytes = 0

  const checkLine = (line: string): string | null => {
    if (copyTable !== null) {
      if (line === '\\.') {
        copyTable = null
        return line
      }
      if (copyTable === MIGRATIONS_TABLE) {
        const fields = line.split('\t').map(decodeCopyField)
        const version = fields[migrationColumns.indexOf('version')]
        const checksum = fields[migrationColumns.indexOf('checksum')]
        if (version && checksum) migrations.push({ version, checksum })
      }
      return line
    }
    if (line.startsWith('\\')) {
      if (RESTRICT_LINE.test(line)) return null
      throw new DumpRejectedError('The database copy contains a psql command')
    }
    const copy = COPY_START.exec(line)
    if (copy) {
      copyTable = copy[1]!.replace(/"/g, '')
      if (copyTable === MIGRATIONS_TABLE) migrationColumns = copy[2]!.split(',').map(column => column.trim().replace(/"/g, ''))
    }
    return line
  }

  const stream = new Transform({
    construct(callback) {
      this.push(`\\restrict ${restrictKey}\n`)
      callback()
    },
    transform(chunk: Buffer, _encoding, callback: TransformCallback) {
      bytes += chunk.length
      onBytes?.(chunk.length)
      pending += decoder.write(chunk)
      if (pending.length > MAX_PENDING_LINE_BYTES) return callback(new DumpRejectedError('The database copy has a line too long'))
      const lines = pending.split('\n')
      pending = lines.pop() ?? ''
      try {
        const kept = lines.map(checkLine).filter((line): line is string => line !== null)
        callback(null, kept.length ? `${kept.join('\n')}\n` : undefined)
      }
      catch (error) {
        callback(error as Error)
      }
    },
    flush(callback) {
      try {
        pending += decoder.end()
        const last = pending.length ? checkLine(pending) : null
        if (copyTable !== null) throw new DumpRejectedError('The database copy is cut short (inside a COPY)')
        callback(null, `${last !== null ? `${last}\n` : ''}\\unrestrict ${restrictKey}\n`)
      }
      catch (error) {
        callback(error as Error)
      }
    },
  })
  return { stream, readMigrations: () => [...migrations], readBytes: () => bytes }
}
