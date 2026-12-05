import type { NetworkSettings } from '#shared/contracts/infrastructure'
import { normalizeEndpointEntry } from '#shared/network/endpoints'
import { ANY_ORIGIN, mergeOriginLists, normalizeOriginEntry } from '#shared/network/origins'
import { DEFAULT_USER_PATH_TEMPLATE } from '#shared/network/paths'
import { getAppConfig } from '#server/core/config/app-config'

/**
 * Network settings before the setup saves its own: every host accepted, with or without TLS or proxies (the setup
 * code protects the setup itself); the API at .env's API_ENTRIES and the buckets at the root of every host
 * (/<bucket>/…: only the system's assets exist yet). And what the setup offers as a starting point.
 */
const ROOT_PREPATH = '/'

function normalizeEntries(entries: readonly string[]): string[] {
  return [...new Set(entries.map(normalizeEndpointEntry).filter((entry): entry is string => entry !== null))]
}

let setupModeNetwork: NetworkSettings | null = null

export function getSetupModeNetwork(): NetworkSettings {
  setupModeNetwork ??= {
    frontendOrigins: [ANY_ORIGIN],
    apiEntries: normalizeEntries(getAppConfig().API_ENTRIES),
    cdnEntries: [ROOT_PREPATH],
    corsMode: 'any',
    corsOrigins: [],
    trustedProxies: { frontend: ['private'], api: ['private'], cdn: ['private'] },
    cookieDomain: '',
    userPathTemplate: DEFAULT_USER_PATH_TEMPLATE,
  }
  return setupModeNetwork
}

/** Offered by the setup: .env's SITE_HOSTS (or the address the browser used, plus "*"), .env's API and file entries. */
export function buildSuggestedNetwork(requestOrigin: string): NetworkSettings {
  const config = getAppConfig()
  const siteHosts = config.SITE_HOSTS.map(normalizeOriginEntry).filter((entry): entry is string => entry !== null)
  return {
    ...getSetupModeNetwork(),
    frontendOrigins: siteHosts.length ? mergeOriginLists(siteHosts) : mergeOriginLists([requestOrigin], [ANY_ORIGIN]),
    cdnEntries: normalizeEntries(config.CDN_ENTRIES),
    corsMode: 'auto',
    trustedProxies: { frontend: [], api: [], cdn: [] },
  }
}

/** Only for tests: forget the memoised settings (another .env). */
export function resetSetupModeNetwork(): void {
  setupModeNetwork = null
}
