import { isSetupComplete } from '#server/core/config/bootstrap-file'
import { getDatabase, hasDatabase } from '#server/core/database/connection'
import { isLegacyCopyPending, isRoleOnLegacy } from '../storage/file-store'
import { BACKUP_BUCKET_ROLES } from '#shared/domain/backup-archive'
import { findPgTool, measureFreeSpace } from './backup-config'
import { assertBackupsBucketSeparate } from './backup-store'
import { readPgToolMajor } from './pg-tools'

/**
 * What must hold before a backup or a restore touches anything (16.7.0). Each failure is a reason the panel
 * shows (backups.blocked.*); nothing is changed by these checks.
 */
const SPACE_MARGIN_BYTES = 256 * 1024 * 1024

export class BackupBlockedError extends Error {
  constructor(readonly reason: string, readonly params: Record<string, string | number> = {}) {
    super(`Backup blocked: ${reason}`)
  }
}

/** The quick checks, for the panel (no process started, nothing created). @returns the reason, or null */
export async function findBlockingReason(): Promise<string | null> {
  if (!isSetupComplete() || !hasDatabase()) return 'setupPending'
  if (isLegacyCopyPending() || BACKUP_BUCKET_ROLES.some(role => isRoleOnLegacy(role))) return 'legacyStorage'
  try {
    assertBackupsBucketSeparate()
  }
  catch {
    return 'bucketClash'
  }
  if (!(await findPgTool('pg_dump').then(() => true, () => false)) || !(await findPgTool('psql').then(() => true, () => false))) return 'toolsMissing'
  return null
}

/** The database server's major version. */
async function readServerMajor(): Promise<number> {
  const [row] = await getDatabase()<{ major: string }[]>`SELECT (current_setting('server_version_num')::int / 10000)::text AS major`
  return Number(row?.major ?? 0)
}

/** Every check before a job: the quick ones, the tools' version against the server's, and the free space. */
export async function assertJobPossible(neededBytes: number, tool: 'pg_dump' | 'psql'): Promise<void> {
  const reason = await findBlockingReason()
  if (reason) throw new BackupBlockedError(reason)
  const [toolMajor, serverMajor] = await Promise.all([readPgToolMajor(tool), readServerMajor()])
  if (toolMajor < serverMajor) throw new BackupBlockedError('toolsTooOld', { tool: toolMajor, server: serverMajor })
  const free = await measureFreeSpace()
  if (free > 0 && free < neededBytes + SPACE_MARGIN_BYTES) {
    throw new BackupBlockedError('noSpace', { neededMb: Math.ceil((neededBytes + SPACE_MARGIN_BYTES) / 1e6), freeMb: Math.floor(free / 1e6) })
  }
}

/** A restore replaces the "public" schema: the app's user must own it and may create schemas in its database. */
export async function assertSchemaReplaceable(): Promise<void> {
  const [row] = await getDatabase()<{ owns: boolean, canCreate: boolean }[]>`
    SELECT space.nspowner = (SELECT oid FROM pg_roles WHERE rolname = current_user) OR (SELECT rolsuper FROM pg_roles WHERE rolname = current_user) AS owns,
           has_database_privilege(current_database(), 'CREATE') AS can_create
      FROM pg_namespace space WHERE space.nspname = 'public'`
  if (!row?.owns || !row.canCreate) throw new BackupBlockedError('schemaNotOwned')
}
