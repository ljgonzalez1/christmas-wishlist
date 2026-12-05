import { createHash } from 'node:crypto'
import postgres from 'postgres'
import type { DatabaseConnection } from '#shared/contracts/infrastructure'
import type { BackupMigration } from '#shared/domain/backup-archive'

/**
 * The database held still for a backup (16.7.0), on a connection of its own: one REPEATABLE READ transaction that
 * takes SHARE locks on every table of the app (reads go on, any write waits) and exports its snapshot, so pg_dump
 * copies exactly what this transaction sees and the row counts match the copy.
 *
 * It can never outlive its limits: the locks are only waited for a short time (lock_timeout), the server itself ends
 * the transaction if it is left idle past the freeze limit (idle_in_transaction_session_timeout: a dead-man switch
 * even if this process hangs), and a timer here closes the connection at the same limit. Closing the connection,
 * for whatever reason, always releases the locks.
 */
/** Milliseconds (20 s): the connection parameter takes the server's default unit */
const LOCK_WAIT = 20_000
const DEAD_MAN_MARGIN_MS = 30_000
/** format('%I.%I') of the app's own tables: lowercase identifiers, quoted only when needed */
const SAFE_TABLE_NAME = /^public\.(?:[a-z_][a-z0-9_]*|"[a-z0-9_]+")$/

export interface FrozenDatabase {
  snapshot: string
  databaseName: string
  serverVersion: string
  serverMajor: number
  migrations: BackupMigration[]
  tables: Record<string, number>
  installation: string
  release: () => Promise<void>
}

function openFreezeConnection(connection: DatabaseConnection, maxMs: number): postgres.Sql {
  return postgres({
    host: connection.host.replace(/^\[|\]$/g, ''),
    port: connection.port,
    database: connection.name,
    username: connection.user,
    password: connection.password,
    ssl: connection.ssl === 'disable' ? false : connection.ssl,
    max: 1,
    idle_timeout: 0,
    connect_timeout: 10,
    prepare: false,
    onnotice: () => {},
    connection: {
      application_name: 'lista-backup-freeze',
      lock_timeout: LOCK_WAIT,
      statement_timeout: 60_000,
      idle_in_transaction_session_timeout: maxMs + DEAD_MAN_MARGIN_MS,
    },
  })
}

/** Row counts of every table of the app, read inside the frozen transaction. */
async function countRows(sql: postgres.ReservedSql): Promise<Record<string, number>> {
  const rows = await sql<{ name: string, rows: string }[]>`
    SELECT table_name AS name,
           (xpath('/row/c/text()', query_to_xml(format('SELECT count(*) AS c FROM %I.%I', table_schema, table_name), false, true, '')))[1]::text AS rows
      FROM information_schema.tables
     WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
     ORDER BY table_name`
  return Object.fromEntries(rows.map(row => [row.name, Number(row.rows)]))
}

/**
 * Freezes the database (at most `maxMs`). Fails, leaving nothing held, when the locks cannot be taken quickly
 * (something kept writing).
 */
export async function freezeDatabase(connection: DatabaseConnection, maxMs: number): Promise<FrozenDatabase> {
  const client = openFreezeConnection(connection, maxMs)
  let isReleased = false
  const release = async (): Promise<void> => {
    if (isReleased) return
    isReleased = true
    clearTimeout(timer)
    await client.end({ timeout: 2 }).catch(() => {})
  }
  const timer = setTimeout(() => void release(), maxMs)
  timer.unref()
  try {
    const sql = await client.reserve()
    // The list first, outside the transaction: the transaction's snapshot must be taken AFTER the locks
    const names = (await sql<{ name: string }[]>`SELECT format('%I.%I', schemaname, tablename) AS name FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename`)
      .map(row => row.name)
    if (!names.length || names.some(name => !SAFE_TABLE_NAME.test(name))) throw new Error('Unexpected table names in the database')
    await sql`BEGIN ISOLATION LEVEL REPEATABLE READ`
    await sql.unsafe(`LOCK TABLE ${names.join(', ')} IN SHARE MODE`)
    const [snapshot] = await sql<{ id: string }[]>`SELECT pg_export_snapshot() AS id`
    const [server] = await sql<{ name: string, version: string, major: string }[]>`
      SELECT current_database() AS name, current_setting('server_version') AS version, (current_setting('server_version_num')::int / 10000)::text AS major`
    const migrations = await sql<BackupMigration[]>`SELECT version, checksum FROM schema_migrations ORDER BY version`
    const [seed] = await sql<{ seed: string }[]>`SELECT seed::text AS seed FROM deployment WHERE id = 1`
    const tables = await countRows(sql)
    return {
      snapshot: snapshot!.id, databaseName: server!.name, serverVersion: server!.version, serverMajor: Number(server!.major),
      migrations: migrations.map(row => ({ version: row.version, checksum: row.checksum })), tables,
      installation: createHash('sha256').update(`lista-installation:${seed?.seed ?? ''}`).digest('hex').slice(0, 16),
      release,
    }
  }
  catch (error) {
    await release()
    throw error
  }
}
