import { randomBytes } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { Readable } from 'node:stream'
import type { DatabaseConnection } from '#shared/contracts/infrastructure'
import type { BackupMigration } from '#shared/domain/backup-archive'
import { requireDatabaseConnection } from './backup-config'
import { createDumpGuard } from './dump-guard'
import { runPsqlScript } from './pg-tools'

/**
 * The database side of a restore (16.7.0): ONE transaction run by psql that renames the current "public" schema
 * aside, loads the dump into a new one, checks it (migrations, rows of every table, an active admin), carries over
 * what must survive a restore (the list of backups, the backup schedule, the admin's own session) and only then
 * drops the old schema and commits. Any error, the time limit or a lost connection rolls the whole transaction back:
 * the database is then exactly as it was.
 */
const PREVIOUS_SCHEMA = 'lista_restore_previous'
const CARRIED_SETTINGS = ['backup_schedule', 'backup_last_slot']
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const SAFE_TEXT = /^[0-9a-z_]+$/
const SAFE_MIGRATIONS = /^[0-9a-z_:|]*$/

export interface DatabaseLoad {
  dumpPath: string
  migrations: BackupMigration[]
  tables: Record<string, number>
  /** The admin's session to keep (when its account is the same in the restored data), or null */
  keepSession: { id: string, tokenVersion: number } | null
  signal: AbortSignal
  onBytes: (bytes: number) => void
}

function quoteText(value: string, pattern = SAFE_TEXT): string {
  if (!pattern.test(value)) throw new Error('Unexpected value in the restore script')
  return `'${value}'`
}

function buildPreamble(): string {
  return [
    'SET client_min_messages = warning;',
    'BEGIN;',
    `SET lock_timeout = '60s';`,
    `DROP SCHEMA IF EXISTS ${PREVIOUS_SCHEMA} CASCADE;`,
    `ALTER SCHEMA public RENAME TO ${PREVIOUS_SCHEMA};`,
    '',
  ].join('\n')
}

function buildChecks(load: DatabaseLoad): string {
  const migrations = load.migrations.map(entry => `${entry.version}:${entry.checksum}`).sort().join('|')
  const expected = Object.entries(load.tables).map(([name, rows]) => `(${quoteText(name)}, ${Math.trunc(rows)})`).join(', ')
  return `
SET lock_timeout = '60s';
SELECT pg_catalog.set_config('search_path', '', false);
DO $lista_check$
BEGIN
  IF (SELECT string_agg(version || ':' || checksum, '|' ORDER BY version || ':' || checksum COLLATE "C") FROM public.schema_migrations)
     IS DISTINCT FROM ${quoteText(migrations, SAFE_MIGRATIONS)}::text THEN
    RAISE EXCEPTION 'lista-restore: the restored migrations differ';
  END IF;
END
$lista_check$;
CREATE TEMPORARY TABLE pg_temp.lista_restore_expected (name text PRIMARY KEY, rows bigint NOT NULL) ON COMMIT DROP;
INSERT INTO pg_temp.lista_restore_expected (name, rows) VALUES ${expected};
DO $lista_check$
DECLARE
  item record;
  actual bigint;
BEGIN
  IF (SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE') <> (SELECT count(*) FROM pg_temp.lista_restore_expected) THEN
    RAISE EXCEPTION 'lista-restore: the restored tables differ';
  END IF;
  FOR item IN SELECT name, rows FROM pg_temp.lista_restore_expected LOOP
    EXECUTE format('SELECT count(*) FROM public.%I', item.name) INTO actual;
    IF actual <> item.rows THEN
      RAISE EXCEPTION 'lista-restore: table % has % rows instead of %', item.name, actual, item.rows;
    END IF;
  END LOOP;
  IF NOT EXISTS (SELECT 1 FROM public.users WHERE role = 'admin' AND status = 'active') THEN
    RAISE EXCEPTION 'lista-restore: no active administrator';
  END IF;
END
$lista_check$;
`
}

function buildCarryOver(load: DatabaseLoad): string {
  const settings = CARRIED_SETTINGS.map(name => quoteText(name)).join(', ')
  const lines = [
    `INSERT INTO public.backups SELECT * FROM ${PREVIOUS_SCHEMA}.backups ON CONFLICT (object_name) DO NOTHING;`,
    `DELETE FROM public.settings WHERE key IN (${settings});`,
    `INSERT INTO public.settings (key, value, updated_at) SELECT key, value, updated_at FROM ${PREVIOUS_SCHEMA}.settings WHERE key IN (${settings});`,
  ]
  if (load.keepSession && UUID.test(load.keepSession.id) && Number.isSafeInteger(load.keepSession.tokenVersion)) {
    lines.push(`INSERT INTO public.sessions SELECT kept.* FROM ${PREVIOUS_SCHEMA}.sessions kept
  WHERE kept.id = '${load.keepSession.id}'::uuid AND kept.impersonator_id IS NULL
    AND EXISTS (SELECT 1 FROM public.users account WHERE account.id = kept.user_id AND account.role = 'admin' AND account.status = 'active' AND account.token_version = ${load.keepSession.tokenVersion})
  ON CONFLICT (id) DO NOTHING;`)
  }
  return `${lines.join('\n')}\nDROP SCHEMA ${PREVIOUS_SCHEMA} CASCADE;\nCOMMIT;\n`
}

/** The whole script, streamed: preamble, the guarded dump, checks, carry-over, commit. */
async function* streamScript(load: DatabaseLoad): AsyncGenerator<Buffer> {
  yield Buffer.from(buildPreamble())
  const guard = createDumpGuard(randomBytes(24).toString('hex'), load.onBytes)
  const source = createReadStream(load.dumpPath)
  source.on('error', error => guard.stream.destroy(error))
  for await (const chunk of source.pipe(guard.stream)) yield Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as string)
  yield Buffer.from(buildChecks(load))
  yield Buffer.from(buildCarryOver(load))
}

export async function loadDatabase(load: DatabaseLoad, connection: DatabaseConnection = requireDatabaseConnection()): Promise<void> {
  await runPsqlScript({ connection, script: Readable.from(streamScript(load)), signal: load.signal, applicationName: 'lista-restore' })
}
