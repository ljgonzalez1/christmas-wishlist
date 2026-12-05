import { StorageError } from '#server/core/storage/s3-client'
import { ZipFormatError } from '#server/core/archive/zip-reader'
import { describeError } from '#server/core/logging/logger'
import { JobStoppedError } from './backup-capture'
import { BackupBlockedError } from './backup-checks'
import { BackupStoreError } from './backup-store'
import { DumpRejectedError } from './dump-guard'
import { PgToolError } from './pg-tools'

/**
 * Why a job ended badly, as a line of its log (backups.log.*): known causes by name, anything else with a short
 * technical detail. Never a password or a token (none reaches these errors).
 */
const DETAIL_MAX_CHARACTERS = 300

/** A restore refused before anything changed (the archive does not fit this site). */
export class RestoreRefusedError extends Error {
  constructor(readonly key: string, readonly params: Record<string, string | number> = {}) {
    super(`Restore refused: ${key}`)
  }
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function describeJobFailure(error: unknown): { key: string, params?: Record<string, string | number> } {
  const detail = String((error as Error)?.message ?? describeError(error)).slice(0, DETAIL_MAX_CHARACTERS)
  if (error instanceof BackupBlockedError) return { key: `blocked${capitalize(error.reason)}`, params: error.params }
  if (error instanceof RestoreRefusedError) return { key: error.key, params: error.params }
  if (error instanceof JobStoppedError) return { key: 'stoppedTimeLimit' }
  if (error instanceof DumpRejectedError) return { key: 'failedDumpRejected' }
  if (error instanceof ZipFormatError) return { key: 'failedArchive', params: { detail } }
  if (error instanceof PgToolError) return { key: 'failedDatabaseTool', params: { detail } }
  if (error instanceof StorageError || error instanceof BackupStoreError) return { key: 'failedStorage', params: { detail } }
  return { key: 'failedUnexpected', params: { detail } }
}
