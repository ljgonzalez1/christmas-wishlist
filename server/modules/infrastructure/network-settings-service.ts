import type { NetworkSettings } from '#shared/contracts/infrastructure'
import { convertLegacyNetwork, isLegacyNetwork } from '#shared/network/legacy-network'
import { isPublicOrigin } from '#shared/network/origins'
import { networkSettingsSchema } from '#shared/validation/infrastructure'
import { getAppConfig } from '#server/core/config/app-config'
import { isSetupComplete } from '#server/core/config/bootstrap-file'
import { getDatabase, type QueryRunner } from '#server/core/database/connection'
import { describeError, logger } from '#server/core/logging/logger'
import { getStorageBuckets } from '../storage/storage-config'
import { readSetting, saveSetting } from '../settings/settings-repository'
import { findNetworkSaveProblems } from './network-checks'
import { getSetupModeNetwork } from './network-defaults'

/**
 * Addresses, paths, CORS and proxies, read on every request: kept in memory and reloaded whenever they are saved
 * (one process serves the site). Before the setup is complete everything is accepted.
 *
 * Also kept: the public address the admin last opened the site at ("seen public origin"). E-mails and shared links
 * need the site's public address; when the frontend list names none (only "*", or only a local address such as
 * http://localhost:3000 from a setup made through a tunnel), this one is used instead of a local address nobody
 * outside can open. Only the admin's own page loads count (a browser sends its cookies only to the real site).
 */
const NETWORK_SETTING_KEY = 'network'
const SEEN_ORIGIN_KEY = 'seen_public_origin'
/** 16's value, kept as it was when it is converted (nothing the admin wrote is lost) */
const LEGACY_NETWORK_KEY = 'network_v16'
/** The .env addresses last applied (SITE_HOSTS, API_ENTRIES, CDN_ENTRIES): applied again only when they change */
const ENV_APPLIED_KEY = 'network_env_applied'

let snapshot: NetworkSettings | null = null
let seenPublicOrigin: string | null = null

export function getNetworkSettings(): NetworkSettings {
  if (!isSetupComplete()) return getSetupModeNetwork()
  return snapshot ?? getSetupModeNetwork()
}

export function getSeenPublicOrigin(): string | null {
  return isSetupComplete() ? seenPublicOrigin : null
}

/**
 * Release 16 saved one API path and one photo path: converted once into entries with the same public addresses,
 * 16's value kept beside it. When the converted value is not valid, nothing is overwritten (the admin fixes it in
 * the panel).
 */
async function upgradeLegacyNetwork(runner: QueryRunner, stored: unknown): Promise<unknown> {
  if (!isLegacyNetwork(stored)) return stored
  const converted = convertLegacyNetwork(stored)
  const parsed = networkSettingsSchema.safeParse(converted)
  if (!parsed.success) {
    logger.error('upgrade from 16: the network settings could not be converted; fix them in Administration → Infrastructure', { fields: parsed.error.issues.slice(0, 5).map(issue => issue.path.join('.')).join(', ') })
    return converted
  }
  // Only the app writes; the sentinel uses the converted value as it is
  if (getAppConfig().ROLE !== 'app') return parsed.data
  if ((await readSetting(runner, LEGACY_NETWORK_KEY)) === undefined) await saveSetting(runner, LEGACY_NETWORK_KEY, stored)
  await saveSetting(runner, NETWORK_SETTING_KEY, parsed.data)
  logger.info('upgrade from 16: network settings converted (same addresses)', { apiEntries: parsed.data.apiEntries.join(', '), cdnEntries: parsed.data.cdnEntries.join(', ') })
  return parsed.data
}

/** The address variables .env sets explicitly (a default is never applied over the panel's values). */
function readExplicitEnvironmentAddresses(): Partial<Pick<NetworkSettings, 'frontendOrigins' | 'apiEntries' | 'cdnEntries'>> {
  const read = (name: string): string[] | null => {
    const value = process.env[name]?.trim()
    return value ? value.split(',').map(entry => entry.trim()).filter(Boolean) : null
  }
  const siteHosts = read('SITE_HOSTS')
  const apiEntries = read('API_ENTRIES')
  const cdnEntries = read('CDN_ENTRIES')
  return {
    ...(siteHosts ? { frontendOrigins: siteHosts } : {}),
    ...(apiEntries ? { apiEntries } : {}),
    ...(cdnEntries ? { cdnEntries } : {}),
  }
}

/**
 * .env wins when it CHANGES: SITE_HOSTS / API_ENTRIES / CDN_ENTRIES written in .env replace the saved ones the first
 * start after they were edited there (checked like a save in the panel: an invalid value is reported and ignored).
 * While .env stays the same, what the admin saves in the panel is kept.
 */
async function applyEnvironmentAddresses(runner: QueryRunner, current: NetworkSettings): Promise<NetworkSettings> {
  const overrides = readExplicitEnvironmentAddresses()
  if (!Object.keys(overrides).length) return current
  const fingerprint = JSON.stringify(overrides)
  if ((await readSetting(runner, ENV_APPLIED_KEY)) === fingerprint) return current
  const parsed = networkSettingsSchema.safeParse({ ...current, ...overrides })
  const problems = parsed.success ? await findNetworkSaveProblems(runner, parsed.data, getStorageBuckets()) : []
  if (!parsed.success || problems.length) {
    logger.error('.env addresses not applied (SITE_HOSTS / API_ENTRIES / CDN_ENTRIES): fix them or remove them from .env', {
      problems: parsed.success ? problems.map(problem => `${problem.field}: ${problem.code}${problem.detail ? ` (${problem.detail})` : ''}`).join('; ') : parsed.error.issues.slice(0, 5).map(issue => issue.path.join('.')).join(', '),
    })
    return current
  }
  await saveSetting(runner, NETWORK_SETTING_KEY, parsed.data)
  await saveSetting(runner, ENV_APPLIED_KEY, fingerprint)
  logger.info('.env addresses applied over the saved ones (they changed in .env)', { variables: Object.keys(overrides).join(', ') })
  return parsed.data
}

/** Reads them from the database (start-up, and after each change). */
export async function loadNetworkSettings(runner: QueryRunner = getDatabase()): Promise<NetworkSettings> {
  const [rawStored, seen] = await Promise.all([readSetting(runner, NETWORK_SETTING_KEY), readSetting(runner, SEEN_ORIGIN_KEY)])
  const stored = await upgradeLegacyNetwork(runner, rawStored)
  const parsed = networkSettingsSchema.safeParse(stored)
  // Never silently: with the setup's open defaults every link would point to a local address
  if (!parsed.success && stored !== undefined) logger.error('stored network settings are invalid: using the open defaults until they are saved again', { fields: parsed.error.issues.slice(0, 5).map(issue => issue.path.join('.')).join(', ') })
  snapshot = parsed.success ? parsed.data : getSetupModeNetwork()
  seenPublicOrigin = typeof seen === 'string' && isPublicOrigin(seen) ? seen : null
  if (parsed.success && isSetupComplete() && getAppConfig().ROLE === 'app') {
    snapshot = await applyEnvironmentAddresses(runner, snapshot).catch((error: unknown) => {
      logger.error('.env addresses could not be applied', { error: describeError(error) })
      return snapshot as NetworkSettings
    })
  }
  return snapshot
}

export async function saveNetworkSettings(runner: QueryRunner, network: NetworkSettings): Promise<void> {
  await saveSetting(runner, NETWORK_SETTING_KEY, network)
  snapshot = network
}

/** Remembers the public address the admin used (only when it changed). */
export async function rememberSeenPublicOrigin(runner: QueryRunner, origin: string): Promise<void> {
  if (origin === seenPublicOrigin || !isPublicOrigin(origin)) return
  seenPublicOrigin = origin
  await saveSetting(runner, SEEN_ORIGIN_KEY, origin)
  logger.info('public site address seen', { origin })
}
