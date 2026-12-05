import type { H3Event } from 'h3'
import { BUCKET_ROLES, type DatabaseConnection, type InfrastructureView, type NetworkSettings, type StorageConnection } from '#shared/contracts/infrastructure'
import { listEndpointOrigins } from '#shared/network/endpoints'
import { isHostInOrigins } from '#shared/network/origins'
import { getAppConfig } from '#server/core/config/app-config'
import { getBootstrap, saveBootstrap } from '#server/core/config/bootstrap-file'
import { getDatabase } from '#server/core/database/connection'
import { ConflictError, UnprocessableContentError } from '#server/core/errors/app-errors'
import { getRawRequestHost } from '#server/core/http/hosts'
import { getSiteIdentity } from '../settings/site-identity-service'
import { getSiteSettings } from '../settings/site-settings-service'
import { logger } from '#server/core/logging/logger'
import { checkStorage, isLegacyCopyPending } from '../storage/file-store'
import { cloneStoredFiles } from '../storage/storage-clone'
import { copyLegacyFiles } from '../storage/legacy-storage-upgrade'
import { getStorageBuckets, getStorageConnection } from '../storage/storage-config'
import { assertNetworkSavable } from './network-checks'
import { getNetworkSettings, saveNetworkSettings } from './network-settings-service'

/**
 * The admin edits everything the setup chose, except the administrator's username and the structure locale.
 * Saving addresses that would shut out the browser doing it is refused, so nobody locks themselves out.
 */
export async function getInfrastructureView(): Promise<InfrastructureView> {
  const bootstrap = getBootstrap()
  if (!bootstrap.database || !bootstrap.storage) throw new ConflictError('errors.setupPending')
  return {
    network: getNetworkSettings(),
    storage: { ...bootstrap.storage, secretKey: '' },
    buckets: getStorageBuckets(),
    hasStorageSecret: bootstrap.storage.secretKey !== '',
    database: { ...bootstrap.database, password: '' },
    identity: getSiteIdentity(),
    structureLocale: (await getSiteSettings()).structureLocale,
    keysDirectory: getAppConfig().KEYS_DIR,
  }
}

/**
 * The browser saving must still reach the site afterwards (its host stays a page host or an API host), and the
 * checks of the setup apply again: no clashing paths, and no member called like a path the change would reserve.
 */
export async function updateNetwork(event: H3Event, network: NetworkSettings): Promise<void> {
  const host = getRawRequestHost(event)
  if (!isHostInOrigins(host, network.frontendOrigins) && !isHostInOrigins(host, listEndpointOrigins(network.apiEntries))) throw new ConflictError('errors.lockout')
  await assertNetworkSavable(getDatabase(), network, getStorageBuckets())
  await saveNetworkSettings(getDatabase(), network)
}

/** The panel never receives saved secrets: an empty one stands for the saved one. */
export function fillSavedStorageSecret(connection: StorageConnection): StorageConnection {
  return connection.secretKey ? connection : { ...connection, secretKey: getBootstrap().storage?.secretKey ?? '' }
}

export function fillSavedDatabasePassword(connection: DatabaseConnection): DatabaseConnection {
  return connection.password ? connection : { ...connection, password: getBootstrap().database?.password ?? '' }
}

/**
 * The new storage must pass the write/read/delete check in all four buckets (created there when missing); then
 * every file is copied to it and only then the site switches. A copy that failed for some files keeps the old one.
 */
export async function updateStorage(connection: StorageConnection): Promise<void> {
  const next = fillSavedStorageSecret(connection)
  const current = getStorageConnection()
  const check = await checkStorage(next, getStorageBuckets(), BUCKET_ROLES)
  if (!check.isWorking) throw new UnprocessableContentError('errors.connectionFailed', { problem: check.problem ?? '' })
  const isSameStorage = JSON.stringify(next) === JSON.stringify(current)
  if (!isSameStorage) {
    // Upgraded from 16: the old bucket's files first go to the four buckets, or the new storage would miss them
    await copyLegacyFiles()
    if (isLegacyCopyPending()) throw new UnprocessableContentError('errors.connectionFailed', { problem: 'the files of release 16 are still being copied into the four buckets; try again later' })
    const copy = await cloneStoredFiles(current, next)
    logger.info('files copied to the new storage', { ...copy })
    if (copy.failed) throw new UnprocessableContentError('errors.connectionFailed', { problem: `${copy.failed} files could not be copied` })
  }
  await saveBootstrap({ storage: next })
}
