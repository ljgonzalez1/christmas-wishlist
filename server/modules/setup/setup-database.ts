import type { ConnectionCheck, DatabaseConnection } from '#shared/contracts/infrastructure'
import { getAppConfig } from '#server/core/config/app-config'
import { saveBootstrap } from '#server/core/config/bootstrap-file'
import { findKey, writeKey } from '#server/core/config/keys-store'
import { closeDatabase, openPool } from '#server/core/database/connection'
import { UnprocessableContentError } from '#server/core/errors/app-errors'
import { logger } from '#server/core/logging/logger'
import { runMigrations } from '../bootstrap/migration-runner'
import { loadNetworkSettings } from '../infrastructure/network-settings-service'
import { loadSiteIdentity } from '../settings/site-identity-service'
import { summarizeProblem } from '#server/core/errors/problem-summary'

/**
 * The setup's database step (also the admin's later): PostgreSQL 15 or newer, one database through one account.
 * Saving writes bootstrap.json, reopens the pool and migrates. Optionally the account's password is changed on the
 * server first (ALTER ROLE), e.g. to replace the generated one of the bundled database.
 */
const MINIMUM_SERVER_VERSION = 150_000

interface ServerFacts {
  version: string
  versionNumber: number
}

async function readServerFacts(connection: DatabaseConnection): Promise<ServerFacts> {
  const pool = openPool(connection, 1)
  try {
    const [row] = await pool<{ version: string, versionNumber: string }[]>`
      SELECT current_setting('server_version') AS version, current_setting('server_version_num') AS version_number`
    return { version: row?.version ?? '?', versionNumber: Number(row?.versionNumber ?? 0) }
  }
  finally {
    await pool.end({ timeout: 2 }).catch(() => {})
  }
}

export async function checkDatabaseConnection(connection: DatabaseConnection): Promise<ConnectionCheck> {
  try {
    const facts = await readServerFacts(connection)
    if (facts.versionNumber < MINIMUM_SERVER_VERSION) return { isWorking: false, detail: `PostgreSQL ${facts.version}`, problem: 'PostgreSQL 15 or newer is needed' }
    return { isWorking: true, detail: `PostgreSQL ${facts.version}`, problem: null }
  }
  catch (error) {
    return { isWorking: false, detail: '', problem: summarizeProblem(error) }
  }
}

/** ALTER ROLE cannot take parameters: the server itself quotes the name and the password. */
async function changeServerPassword(connection: DatabaseConnection, newPassword: string): Promise<void> {
  const pool = openPool(connection, 1)
  try {
    const [quoted] = await pool<{ role: string, secret: string }[]>`SELECT quote_ident(current_user) AS role, quote_literal(${newPassword}) AS secret`
    if (!quoted) throw new Error('could not quote the new password')
    await pool.unsafe(`ALTER ROLE ${quoted.role} PASSWORD ${quoted.secret}`)
  }
  finally {
    await pool.end({ timeout: 2 }).catch(() => {})
  }
}

function isBundledDatabase(connection: DatabaseConnection): boolean {
  const config = getAppConfig()
  return connection.host === config.BUNDLED_DB_HOST && connection.user === config.BUNDLED_DB_USER && connection.password === findKey('POSTGRES_PASSWORD')
}

export async function saveDatabaseConnection(connection: DatabaseConnection, newPassword?: string): Promise<ConnectionCheck> {
  const check = await checkDatabaseConnection(connection)
  if (!check.isWorking) throw new UnprocessableContentError('errors.connectionFailed', { problem: check.problem ?? '' })
  let saved = connection
  if (newPassword && newPassword !== connection.password) {
    await changeServerPassword(connection, newPassword)
    if (isBundledDatabase(connection)) await writeKey('POSTGRES_PASSWORD', newPassword)
    saved = { ...connection, password: newPassword }
  }
  await saveBootstrap({ database: saved })
  await closeDatabase()
  await runMigrations()
  await Promise.all([loadNetworkSettings(), loadSiteIdentity()])
  logger.info('database saved', { host: saved.host, database: saved.name, passwordChanged: saved !== connection })
  return check
}
