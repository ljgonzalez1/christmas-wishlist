import postgres from 'postgres'
import { guardQueries } from './parameter-guard'
import type { DatabaseConnection, DatabaseSslMode } from '#shared/contracts/infrastructure'
import { getAppConfig } from '../config/app-config'
import { getBootstrap } from '../config/bootstrap-file'

/**
 * The connection pool. Every query is a parameterised template (never string-built SQL). Column names are converted
 * between snake_case (database) and camelCase (TypeScript) automatically; the keys INSIDE json/jsonb values are left
 * as stored (postgres.camel also renamed them on read, so ids such as "fast_entropy" or "account_approved" never read
 * back and those switches could not be changed).
 */
export type Database = postgres.Sql<{ bigint: number }>
export type Transaction = postgres.TransactionSql<{ bigint: number }>
/** Something that runs queries: the pool or an open transaction. */
export type QueryRunner = Database | Transaction

/** A plain object for a jsonb column (interfaces have no index signature, which postgres.js asks for). */
export function convertToJsonValue(value: object): postgres.JSONValue {
  return value as postgres.JSONValue
}

/** Money (bigint) fits in a JavaScript number (≤ 10¹²). */
const BIGINT_AS_NUMBER = { to: 20, from: [20], parse: (value: string) => Number(value), serialize: (value: number) => String(value) }

let pool: Database | null = null

function selectSslMode(mode: DatabaseSslMode): false | 'require' | 'verify-full' {
  return mode === 'disable' ? false : mode
}

/** A pool for a connection (the app's, or a short-lived one to test what the setup typed). */
export function openPool(connection: DatabaseConnection, maxConnections: number): Database {
  return guardQueries(postgres({
    host: connection.host.replace(/^\[|\]$/g, ''),
    port: connection.port,
    database: connection.name,
    username: connection.user,
    password: connection.password,
    max: maxConnections,
    idle_timeout: 30,
    connect_timeout: 10,
    max_lifetime: 60 * 30,
    prepare: true,
    ssl: selectSslMode(connection.ssl),
    onnotice: () => {},
    connection: { application_name: 'lista-navidena', statement_timeout: 15000 },
    transform: { column: postgres.camel.column, undefined: null },
    types: { bigint: BIGINT_AS_NUMBER },
  }) as Database)
}

/** The site's database (from the setup). Before the setup chose one there is none. */
export function getDatabase(): Database {
  if (pool) return pool
  const connection = getBootstrap().database
  if (!connection) throw new Error('No database yet: finish the setup first')
  pool = openPool(connection, getAppConfig().DB_POOL_MAX)
  return pool
}

export function hasDatabase(): boolean {
  return getBootstrap().database !== null
}

/** Closes the pool (shutdown, or the admin saved another connection: the next query opens the new one). */
export async function closeDatabase(): Promise<void> {
  const current = pool
  pool = null
  await current?.end({ timeout: 5 }).catch(() => {})
}
