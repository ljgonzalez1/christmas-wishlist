import { closeDatabase, getDatabase } from '#server/core/database/connection'
import { registerDeployment } from '#server/core/deployment/deployment-registration'
import { describeError, logger } from '#server/core/logging/logger'
import { refreshImagePresence } from '../images/image-presence'
import { loadPhotoPreviews } from '../images/photo-previews'
import { loadOwnerIds } from '../images/owner-ids'
import { loadNetworkSettings } from '../infrastructure/network-settings-service'
import { listenForNotices } from '../push/push-dispatcher'
import { loadSiteIdentity } from '../settings/site-identity-service'
import { clearSiteSettingsCache } from '../settings/site-settings-service'

/**
 * After the database was replaced (16.7.0): the pool reopened (no connection keeps plans of the old tables), the
 * settings read again, the deployment recorded (a backup of another installation brings its own identity: its
 * sessions then end, as after any new deployment), notices listened to again and the photos checked again. 16.9.0:
 * the addresses and the site's name too, at once rather than at the next start (a machine move: .env addresses that
 * differ from the restored ones are applied then, see network-settings-service).
 */
const CARRIED_TABLES = new Set(['backups', 'settings', 'sessions', 'deployment_history'])

async function reloadRestoredAddresses(): Promise<void> {
  try {
    await Promise.all([loadNetworkSettings(), loadSiteIdentity()])
  }
  catch (error) {
    logger.warn('addresses and site name not read again after the restore (they apply on the next start)', { error: describeError(error) })
  }
}

export async function finishRestoredSite(): Promise<void> {
  await closeDatabase()
  clearSiteSettingsCache()
  await registerDeployment()
  await reloadRestoredAddresses()
  await loadPhotoPreviews()
  await loadOwnerIds()
  listenForNotices()
  void refreshImagePresence().catch((error: unknown) => logger.warn('photo presence not checked after the restore', { error: describeError(error) }))
}

/**
 * The restored database read through the app's own pool: every table with the rows of the backup (the few the
 * restore itself writes to aside) and an active administrator. @throws when anything differs
 */
export async function verifyRestoredDatabase(expected: Record<string, number>): Promise<void> {
  const database = getDatabase()
  const rows = await database<{ name: string, rows: string }[]>`
    SELECT table_name AS name,
           (xpath('/row/c/text()', query_to_xml(format('SELECT count(*) AS c FROM %I.%I', table_schema, table_name), false, true, '')))[1]::text AS rows
      FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'`
  const found = new Map(rows.map(row => [row.name, Number(row.rows)]))
  for (const [name, count] of Object.entries(expected)) {
    if (!found.has(name)) throw new Error(`Restored table missing: ${name}`)
    if (!CARRIED_TABLES.has(name) && found.get(name) !== count) throw new Error(`Restored table ${name} has ${found.get(name)} rows instead of ${count}`)
  }
  if (found.size !== Object.keys(expected).length) throw new Error('The restored tables differ from the backup')
  const [admin] = await database<{ count: string }[]>`SELECT count(*)::text AS count FROM users WHERE role = 'admin' AND status = 'active'`
  if (Number(admin?.count ?? 0) < 1) throw new Error('No active administrator after the restore')
}
