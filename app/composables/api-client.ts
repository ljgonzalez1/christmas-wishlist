import type { LocaleCode } from '#shared/i18n/locale-codes'
import { translate } from '#shared/i18n/translate'
import { INTERNAL_CALL_HEADER } from '#shared/network/internal-paths'
import { createApiClient, type ApiClient, type RawFetcher } from '~/services/api/api-client'
import { convertToApiError, type FallbackMessages } from '~/services/api/fetch-failure'
import { INTERNAL_API_BASE, listApiBases } from '~/utils/api-bases'
import { APP_EVENTS } from '~/utils/app-events'
import { getClientInstanceId } from '~/utils/client-instance'
import { isOpenDuringMaintenance } from '~/utils/maintenance-access'
import { useApiFailureReactions } from './api-failure-reactions'
import { isReadOnlyConnection, useConnectionState } from './connectivity'
import { useLocaleState } from './locale-state'
import { useSiteSettings } from './site-settings'

/** Headers of the original request that server rendering forwards to the internal API (host, proxy, language). */
const FORWARDED_HEADERS = ['host', 'x-forwarded-host', 'x-forwarded-proto', 'x-forwarded-for', 'accept-language']
/** Anti-CSRF marker the API requires on every request */
const REQUESTED_WITH = 'lista-navidena'

function buildFallbackMessages(locale: LocaleCode): FallbackMessages {
  return {
    offline: translate(locale, 'common.offline'),
    fileTooLarge: translate(locale, 'common.fileTooLarge'),
    rejectedPayload: translate(locale, 'errors.payloadRejected'),
    unexpected: translate(locale, 'common.unknownError'),
  }
}

/**
 * Server rendering calls its own internal path; the browser follows the site's API addresses. Read-only (offline,
 * maintenance) it asks its own host, whose service worker answers from the copies saved on this device.
 */
function listBrowserBases(settings: ReturnType<typeof useSiteSettings>, isReadOnly: boolean): string[] {
  if (import.meta.server) return [INTERNAL_API_BASE]
  const bases = listApiBases(settings.value.network, { host: window.location.host, origin: window.location.origin })
  // The service worker answers for every API address alike; read-only, one is enough
  return isReadOnly ? bases.slice(0, 1) : bases
}

/** Offline or in maintenance the service worker answers reads only from this device */
const DEVICE_ONLY_HEADER = 'x-ln-device-only'

function buildRequestHeaders(forwarded: Record<string, string | undefined>, internalCallKey: string | null): Record<string, string> {
  const headers: Record<string, string> = { 'x-requested-with': REQUESTED_WITH }
  // Server rendering calls the internal API, which answers only to the app itself
  if (import.meta.server && internalCallKey) headers[INTERNAL_CALL_HEADER] = internalCallKey
  for (const [name, value] of Object.entries(forwarded)) {
    if (value) headers[name] = value
  }
  if (import.meta.client) headers['x-client-instance'] = getClientInstanceId()
  return headers
}

/**
 * API v1 client bound to the current request: on the server it forwards cookies and proxy headers, in the
 * browser it adds the tab instance. Must be called during setup (it reads the Nuxt context once).
 */
export function useApiClient(extraHeaders: () => Record<string, string> = () => ({})): ApiClient {
  const fetcher = useRequestFetch() as unknown as RawFetcher
  const forwarded = import.meta.server ? useRequestHeaders(FORWARDED_HEADERS) : {}
  const internalCallKey = import.meta.server ? useRequestEvent()?.context.internalCallKey ?? null : null
  const locale = useLocaleState()
  const settings = useSiteSettings()
  const reactToFailure = useApiFailureReactions()
  const connection = useConnectionState()
  const isReadOnly = (): boolean => import.meta.client && isReadOnlyConnection(connection.value)
  return createApiClient({
    fetcher,
    buildHeaders: () => ({ ...buildRequestHeaders(forwarded, internalCallKey), ...extraHeaders(), ...(isReadOnly() ? { [DEVICE_ONLY_HEADER]: '1' } : {}) }),
    listBases: () => listBrowserBases(settings, isReadOnly()),
    describeFailure: failure => convertToApiError(failure, buildFallbackMessages(locale.value)),
    reportFailure: reactToFailure,
    readOfflineMessage: (path) => {
      if (!isReadOnly()) return null
      // Maintenance is for members: signing in (the admin) and out still reach the server, which decides
      if (connection.value === 'maintenance' && isOpenDuringMaintenance(path)) return null
      return translate(locale.value, connection.value === 'maintenance' ? 'errors.maintenance' : 'errors.offline')
    },
    reportResponseTime: (elapsedMs) => {
      if (import.meta.client) window.dispatchEvent(new CustomEvent(APP_EVENTS.responseTime, { detail: elapsedMs }))
    },
  })
}
