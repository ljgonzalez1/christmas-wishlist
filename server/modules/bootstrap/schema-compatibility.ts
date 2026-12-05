/**
 * Whether a database can be migrated by this code. Since release 13 the runner records the checksum of every
 * migration it applies, so a database without checksums (releases 5–12), from another release line (13 reused the
 * name `001_init`; 14 and 15 started again) or with migrations this code does not know is refused untouched instead of being
 * migrated into an inconsistent schema. Release 16 (16.0, 16.1.x) is this line: 16.2 upgrades it in place.
 */

/** `001_init` of earlier release lines that also recorded checksums: told apart from an edited migration. */
const EARLIER_LINE_CHECKSUMS: Readonly<Record<string, string>> = {
  'ad39206cd4307a833ade71993805910223cc68dccad86759bfb11c6891bbff5d': '13',
  '6a8cd491c7acbe03b11f0b5b66e8e946416d00cb509525482393741c9abe3a7f': '14',
  '98539c5f6c5f1750fb6d67ce48c02801a4847b9f540f8cf0efe769c0610a1583': '15',
  // 16's 001_init (3fa4a9ac…) is NOT listed: 16.1 and 16.2 are one line (16.2 adds 016_02_upgrade on top)
}
export interface MigrationFile {
  version: string
  sql: string
  checksum: string
}

export interface AppliedMigration {
  version: string
  checksum: string | null
}

export interface ExistingSchema {
  applied: readonly AppliedMigration[]
  hasMigrationTable: boolean
  hasAccountsTable: boolean
}

export type SchemaVerdict
  = | { kind: 'compatible' }
    | { kind: 'incompatible', reason: string }

/** Pure decision, so it can be tested without a database. */
export function judgeExistingSchema(existing: ExistingSchema, files: readonly MigrationFile[]): SchemaVerdict {
  const known = new Map(files.map(file => [file.version, file.checksum]))
  if (!existing.hasMigrationTable || existing.applied.length === 0) {
    return existing.hasAccountsTable
      ? { kind: 'incompatible', reason: 'the database has tables but no migration history: it was not created by this release line' }
      : { kind: 'compatible' }
  }
  if (existing.applied.some(entry => entry.checksum === null)) {
    return { kind: 'incompatible', reason: 'the database was created by a release older than 13: use a new, empty database' }
  }
  const earlierLine = existing.applied.map(entry => EARLIER_LINE_CHECKSUMS[entry.checksum ?? '']).find(Boolean)
  if (earlierLine) {
    return { kind: 'incompatible', reason: `the database was created by release ${earlierLine}, another release line: use a new, empty database` }
  }
  const unknown = existing.applied.map(entry => entry.version).filter(version => !known.has(version))
  if (unknown.length > 0) {
    return { kind: 'incompatible', reason: `the database has migrations this release does not know (${unknown.join(', ')}): it belongs to a newer or other release` }
  }
  const changed = existing.applied.filter(entry => entry.checksum !== known.get(entry.version))
  if (changed.length > 0) {
    return { kind: 'incompatible', reason: `released migrations were edited after they ran (${changed.map(entry => entry.version).join(', ')})` }
  }
  return { kind: 'compatible' }
}

export class IncompatibleSchemaError extends Error {
  constructor(reason: string) {
    super(`Refusing to migrate: ${reason}. Nothing was changed.`)
    this.name = 'IncompatibleSchemaError'
  }
}
