import { createHash } from 'node:crypto'
import { getDatabase, type QueryRunner } from '#server/core/database/connection'
import { logger } from '#server/core/logging/logger'
import { canUseBaseline, readBaselineIncludes, type SchemaBaseline } from './schema-baseline'
import {
  IncompatibleSchemaError, judgeExistingSchema, type AppliedMigration, type ExistingSchema, type MigrationFile,
} from './schema-compatibility'

/**
 * Brings the database to this release, never two processes at a time. An empty database gets the complete current
 * schema at once (server/assets/schema/current.sql, see schema-baseline.ts); an existing one gets the SQL files of
 * server/assets/migrations it does not have yet, in order, once each. A database from another release line is refused
 * before anything is written; the checksum of every applied file is kept so an edited released migration is noticed
 * on the next start (see schema-compatibility.ts).
 */
const BASELINE_KEY = 'schema:current.sql'

async function readMigrationFiles(): Promise<MigrationFile[]> {
  const storage = useStorage('assets:server')
  const keys = (await storage.getKeys('migrations')).filter(key => key.endsWith('.sql')).sort()
  if (keys.length === 0) throw new Error('No migrations found (server/assets/migrations)')
  const files: MigrationFile[] = []
  for (const key of keys) {
    const content = String(await storage.getItem<string>(key) ?? '')
    const version = key.split(':').pop()!.replace(/\.sql$/, '')
    if (content.trim()) files.push({ version, sql: content, checksum: createHash('sha256').update(content).digest('hex') })
  }
  return files
}

async function readBaseline(): Promise<SchemaBaseline | null> {
  const sql = String(await useStorage('assets:server').getItem<string>(BASELINE_KEY) ?? '')
  return sql.trim() ? { sql, includes: readBaselineIncludes(sql) } : null
}

async function readExistingSchema(runner: QueryRunner): Promise<ExistingSchema> {
  const [presence] = await runner<{ hasMigrationTable: boolean, hasAccountsTable: boolean }[]>`
    SELECT to_regclass('public.schema_migrations') IS NOT NULL AS has_migration_table,
           to_regclass('public.users') IS NOT NULL AS has_accounts_table`
  const applied = presence?.hasMigrationTable
    ? await runner<AppliedMigration[]>`SELECT version, to_jsonb(entry) ->> 'checksum' AS checksum FROM schema_migrations entry`
    : []
  return {
    applied, hasMigrationTable: presence?.hasMigrationTable ?? false, hasAccountsTable: presence?.hasAccountsTable ?? false,
  }
}

async function prepareMigrationTable(runner: QueryRunner): Promise<void> {
  await runner`CREATE TABLE IF NOT EXISTS schema_migrations (version text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now(), checksum text NOT NULL)`
}

/** A new installation: the whole current schema in one go, its migrations recorded as already contained. */
async function installBaseline(transaction: QueryRunner, baseline: SchemaBaseline, files: readonly MigrationFile[]): Promise<Set<string>> {
  logger.info('new database: installing the complete current schema', { includes: baseline.includes.at(-1) })
  await transaction.unsafe(baseline.sql)
  for (const file of files.filter(entry => baseline.includes.includes(entry.version))) {
    await transaction`INSERT INTO schema_migrations (version, checksum) VALUES (${file.version}, ${file.checksum})`
  }
  return new Set(baseline.includes)
}

export async function runMigrations(): Promise<void> {
  const files = await readMigrationFiles()
  const baseline = await readBaseline()
  await getDatabase().begin(async (transaction) => {
    await transaction`SELECT pg_advisory_xact_lock(hashtext('lista-navidena-migrations'))`
    const existing = await readExistingSchema(transaction)
    const verdict = judgeExistingSchema(existing, files)
    if (verdict.kind === 'incompatible') throw new IncompatibleSchemaError(verdict.reason)
    await prepareMigrationTable(transaction)
    const isEmpty = existing.applied.length === 0 && !existing.hasAccountsTable
    const applied = isEmpty && canUseBaseline(baseline, files)
      ? await installBaseline(transaction, baseline, files)
      : new Set(existing.applied.map(entry => entry.version))
    for (const file of files.filter(entry => !applied.has(entry.version))) {
      logger.info('applying migration', { version: file.version })
      await transaction.unsafe(file.sql)
      await transaction`INSERT INTO schema_migrations (version, checksum) VALUES (${file.version}, ${file.checksum})`
    }
  })
}
