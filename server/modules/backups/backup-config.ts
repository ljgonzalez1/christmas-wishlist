import { access, mkdir, readdir, rm, statfs } from 'node:fs/promises'
import { constants } from 'node:fs'
import { join } from 'node:path'
import type { DatabaseConnection } from '#shared/contracts/infrastructure'
import { getAppConfig } from '#server/core/config/app-config'
import { getBootstrap } from '#server/core/config/bootstrap-file'

/**
 * Where and within which limits backups run (16.7.0): the work folder, the time limits, the backups' bucket and
 * the PostgreSQL tools. The tools reach the database with PG* variables given to that child process only (the
 * password never appears on a command line or in a log).
 */
const SECOND_MS = 1000
const MEGABYTE = 1024 * 1024
const PG_TOOL_FALLBACK_DIRS = ['/usr/libexec/postgresql17', '/usr/lib/postgresql/17/bin']

export function readBackupLimits(): { freezeMaxMs: number, restoreMaxMs: number, uploadMaxBytes: number } {
  const config = getAppConfig()
  return {
    freezeMaxMs: config.BACKUP_FREEZE_MAX_SECONDS * SECOND_MS,
    restoreMaxMs: config.BACKUP_RESTORE_MAX_SECONDS * SECOND_MS,
    uploadMaxBytes: config.BACKUP_UPLOAD_MAX_MB * MEGABYTE,
  }
}

export function resolveBackupsBucket(): string {
  return getAppConfig().STORAGE_BUCKET_BACKUPS
}

export function resolveWorkRoot(): string {
  const config = getAppConfig()
  return config.BACKUP_WORK_DIR ?? join(config.FILES_DIR, 'backup-work')
}

/** A new empty folder for one job (only the app's user may read it). */
export async function prepareJobDirectory(jobId: string): Promise<string> {
  const directory = join(resolveWorkRoot(), jobId)
  await mkdir(directory, { recursive: true, mode: 0o700 })
  return directory
}

/** Removes what jobs left in the work folder (at start-up: a job cut short by a restart). */
export async function clearWorkRoot(exceptJobId: string | null = null): Promise<void> {
  const root = resolveWorkRoot()
  const names = await readdir(root).catch(() => [] as string[])
  for (const name of names) {
    if (name !== exceptJobId) await rm(join(root, name), { recursive: true, force: true }).catch(() => {})
  }
}

/** Free bytes where the jobs work (0 when it cannot be told). */
export async function measureFreeSpace(): Promise<number> {
  const root = resolveWorkRoot()
  await mkdir(root, { recursive: true, mode: 0o700 }).catch(() => {})
  try {
    const info = await statfs(root)
    return Number(info.bavail) * Number(info.bsize)
  }
  catch {
    return 0
  }
}

/** pg_dump or psql: BACKUP_PG_BIN_DIR, then the image's PATH, then PostgreSQL 17's usual folders. */
export async function findPgTool(name: 'pg_dump' | 'psql'): Promise<string> {
  const configured = getAppConfig().BACKUP_PG_BIN_DIR
  const candidates = [
    ...(configured ? [join(configured, name)] : []),
    ...(process.env.PATH ?? '').split(':').filter(Boolean).map(directory => join(directory, name)),
    ...PG_TOOL_FALLBACK_DIRS.map(directory => join(directory, name)),
  ]
  for (const candidate of candidates) {
    if (await access(candidate, constants.X_OK).then(() => true, () => false)) return candidate
  }
  throw new Error(`${name} not found (PostgreSQL client tools missing from the image)`)
}

export function requireDatabaseConnection(): DatabaseConnection {
  const connection = getBootstrap().database
  if (!connection) throw new Error('No database yet: finish the setup first')
  return connection
}

/** The environment of a pg_dump or psql child: only what it needs (PATH, the PG* connection, UTC, no locale). */
export function buildPgEnvironment(connection: DatabaseConnection, applicationName: string): NodeJS.ProcessEnv {
  return {
    PATH: process.env.PATH ?? '/usr/local/bin:/usr/bin:/bin',
    HOME: process.env.HOME ?? '/tmp',
    LANG: 'C.UTF-8',
    TZ: 'UTC',
    PGHOST: connection.host.replace(/^\[|\]$/g, ''),
    PGPORT: String(connection.port),
    PGDATABASE: connection.name,
    PGUSER: connection.user,
    PGPASSWORD: connection.password,
    PGSSLMODE: connection.ssl === 'disable' ? 'disable' : connection.ssl,
    PGAPPNAME: applicationName,
    PGCONNECT_TIMEOUT: '15',
    PGCLIENTENCODING: 'UTF8',
  }
}
