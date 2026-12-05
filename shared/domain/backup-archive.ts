/**
 * What a backup is (16.7.0): one ZIP named "<database>_v<app version>_<UTC time to the second>.zip" holding
 * manifest.json (what it contains and for which version), database/backup_completo_<time>.sql (pg_dump) and
 * storage/<bucket>/<key> (every file of the four buckets; never the backups' own bucket) and (16.9.0) keys/keys.json
 * (the keys that read the data, so it can be restored on another machine: a backup is as secret as the .env).
 *
 * A backup can only be restored on the SAME version of the app with the SAME migrations applied: the manifest says
 * which, and the restore also checks the dump itself, never just the file's name.
 */
export const BACKUP_FORMAT = 1
export const MANIFEST_ENTRY = 'manifest.json'
export const KEYS_ENTRY = 'keys/keys.json'
export const DATABASE_ENTRY_PREFIX = 'database/'
export const STORAGE_ENTRY_PREFIX = 'storage/'
export const BACKUP_KINDS = ['manual', 'automatic', 'pre_restore', 'uploaded'] as const
export type BackupKind = typeof BACKUP_KINDS[number]
export const BACKUP_BUCKET_ROLES = ['assets', 'profiles', 'gifts', 'app'] as const

const STAMP_PATTERN = '\\d{4}-\\d{2}-\\d{2}T\\d{2}-\\d{2}-\\d{2}Z'
const BACKUP_NAME_PATTERN = new RegExp(`^([a-z0-9][a-z0-9_-]{0,62})_v(\\d{1,4}\\.\\d{1,4}\\.\\d{1,4})_(${STAMP_PATTERN})(?:-(\\d{1,3}))?\\.zip$`)
const DUMP_NAME_PATTERN = new RegExp(`^database/backup_completo_${STAMP_PATTERN}\\.sql$`)

export interface BackupMigration {
  version: string
  checksum: string
}

export interface BackupManifest {
  format: number
  app: string
  appVersion: string
  createdAt: string
  kind: BackupKind
  database: { name: string, serverVersion: string, dumpEntry: string, dumpBytes: number, dumpSha256: string }
  migrations: BackupMigration[]
  /** Rows per table at the moment of the copy (checked again after a restore) */
  tables: Record<string, number>
  storage: { buckets: Record<string, { files: number, bytes: number }> }
  /** A fingerprint of the installation (never the seed itself): another installation's backup is told apart */
  installation: string
  /** 16.9.0: the keys entry and its SHA-256 (absent in earlier backups) */
  keys?: { entry: string, sha256: string }
}

/** "2026-11-30T04-20-05Z": UTC to the second, safe in URLs and file names. */
export function formatBackupStamp(date: Date): string {
  return date.toISOString().replace(/\.\d{3}Z$/, 'Z').replace(/:/g, '-')
}

/** Back from the stamp to the instant (null if it is not one). */
export function parseBackupStamp(stamp: string): Date | null {
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})Z$/.exec(stamp)
  if (!match) return null
  const date = new Date(`${match[1]}T${match[2]}:${match[3]}:${match[4]}Z`)
  return Number.isNaN(date.getTime()) ? null : date
}

/** The database's name as it goes in a file name (lowercase letters, digits, "-" and "_"). */
export function normalizeDatabaseLabel(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^[^a-z0-9]+/, '').slice(0, 63) || 'lista'
}

export function buildBackupName(databaseName: string, appVersion: string, createdAt: Date, copy = 0): string {
  return `${normalizeDatabaseLabel(databaseName)}_v${appVersion}_${formatBackupStamp(createdAt)}${copy > 0 ? `-${copy}` : ''}.zip`
}

export function buildDumpEntry(createdAt: Date): string {
  return `${DATABASE_ENTRY_PREFIX}backup_completo_${formatBackupStamp(createdAt)}.sql`
}

/** A backup's object name, read back (null for anything else in the bucket). */
export function parseBackupName(name: string): { database: string, appVersion: string, createdAt: Date } | null {
  const match = BACKUP_NAME_PATTERN.exec(name)
  const createdAt = match ? parseBackupStamp(match[3]!) : null
  return match && createdAt ? { database: match[1]!, appVersion: match[2]!, createdAt } : null
}

export function isDumpEntry(name: string): boolean {
  return DUMP_NAME_PATTERN.test(name)
}

/** "storage/gifts/abc.webp" → { role: 'gifts', key: 'abc.webp' } (null for anything else). */
export function parseStorageEntry(name: string): { role: typeof BACKUP_BUCKET_ROLES[number], key: string } | null {
  if (!name.startsWith(STORAGE_ENTRY_PREFIX)) return null
  const rest = name.slice(STORAGE_ENTRY_PREFIX.length)
  const slash = rest.indexOf('/')
  const role = rest.slice(0, slash) as typeof BACKUP_BUCKET_ROLES[number]
  const key = rest.slice(slash + 1)
  return slash > 0 && BACKUP_BUCKET_ROLES.includes(role) && key.length > 0 ? { role, key } : null
}

function compareVersions(left: string, right: string): number {
  const [leftParts, rightParts] = [left.split('.').map(Number), right.split('.').map(Number)]
  for (let index = 0; index < 3; index++) {
    const difference = (leftParts[index] ?? 0) - (rightParts[index] ?? 0)
    if (difference !== 0) return Math.sign(difference)
  }
  return 0
}

export type BackupCompatibility = 'compatible' | 'newerVersion' | 'olderVersion' | 'otherMigrations' | 'unreadable'

/**
 * Whether a backup can be restored here: the same app version and exactly the same migrations (names and
 * checksums). A backup of another version is kept and listed, but never restored.
 */
export function judgeBackupCompatibility(manifest: Pick<BackupManifest, 'appVersion' | 'migrations'> | null, current: { appVersion: string, migrations: BackupMigration[] }): BackupCompatibility {
  if (!manifest || typeof manifest.appVersion !== 'string' || !Array.isArray(manifest.migrations)) return 'unreadable'
  const order = compareVersions(manifest.appVersion, current.appVersion)
  if (order > 0) return 'newerVersion'
  if (order < 0) return 'olderVersion'
  const describe = (migrations: BackupMigration[]): string => migrations.map(entry => `${entry.version}:${entry.checksum}`).sort().join('|')
  return describe(manifest.migrations) === describe(current.migrations) ? 'compatible' : 'otherMigrations'
}
