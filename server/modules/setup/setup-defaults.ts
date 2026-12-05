import type { H3Event } from 'h3'
import type { AccessSettings, SetupDefaults } from '#shared/contracts/infrastructure'
import { DEFAULT_SESSION_DAYS } from '#shared/contracts/infrastructure'
import { getAppConfig } from '#server/core/config/app-config'
import { getBootstrap } from '#server/core/config/bootstrap-file'
import { findKey } from '#server/core/config/keys-store'
import { isHttpsRequest } from '#server/core/http/client-info'
import { getRequestHost } from '#server/core/http/hosts'
import { buildSuggestedNetwork } from '../infrastructure/network-defaults'
import { readEnvBuckets, readEnvStorageConnection } from '../storage/storage-config'

/** What every setup field starts with: .env's (Docker's services, the generated keys) or what was saved before. */
const DEFAULT_ACCESS: AccessSettings = {
  registrationMode: 'request', allowRelease: true, requireEmailCode: true, showClaimedSection: false, ownersSeeClaims: false,
  allowGiverReveal: false, sessionDays: DEFAULT_SESSION_DAYS,
}

/** "https://app.example.com" as the browser reached this request (through trusted proxies). */
export function readRequestOrigin(event: H3Event): string {
  return `${isHttpsRequest(event) ? 'https' : 'http'}://${getRequestHost(event)}`
}

export function buildSetupDefaults(event: H3Event): SetupDefaults {
  const config = getAppConfig()
  const bootstrap = getBootstrap()
  const requestOrigin = readRequestOrigin(event)
  return {
    requestOrigin,
    defaults: {
      database: bootstrap.database ?? {
        host: config.BUNDLED_DB_HOST, port: config.BUNDLED_DB_PORT, name: config.BUNDLED_DB_NAME, user: config.BUNDLED_DB_USER,
        password: findKey('POSTGRES_PASSWORD') ?? '', ssl: 'disable',
      },
      storage: bootstrap.storage ?? readEnvStorageConnection(),
      buckets: readEnvBuckets(),
      network: buildSuggestedNetwork(requestOrigin),
      access: DEFAULT_ACCESS,
    },
  }
}
