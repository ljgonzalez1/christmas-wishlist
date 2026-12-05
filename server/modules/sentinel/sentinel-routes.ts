import type { NetworkSettings } from '#shared/contracts/infrastructure'
import { isConcreteEndpoint, parseEndpointList } from '#shared/network/endpoints'
import { findPreferredOrigin, listConcreteOrigins } from '#shared/network/origins'
import { LIVENESS_PATH } from '#server/core/http/health-paths'

/**
 * Ways to reach the app: its internal address (Docker's), every concrete page host and every API entry, each
 * with the exact URL its liveness check answers at ("<entry>/health/live": the API's paths are the admin's).
 */
export interface WatchedRoute {
  label: string
  baseUrl: URL
  /** Pages: "/" of the route; API: its liveness URL */
  probeUrl: URL
  hostHeader?: string
  /** The internal route calls the internal path, which answers only with the app's own key */
  isInternal: boolean
}

export interface WatchedRoutes {
  pages: WatchedRoute[]
  api: WatchedRoute[]
}

const LIVENESS_SUFFIX = '/health/live'

function buildPageRoutes(origins: string[], internal: WatchedRoute): WatchedRoute[] {
  const seenOrigins = new Set<string>([internal.baseUrl.origin])
  const external = listConcreteOrigins(origins).flatMap((origin) => {
    const baseUrl = new URL(origin)
    if (seenOrigins.has(baseUrl.origin)) return []
    seenOrigins.add(baseUrl.origin)
    return [{ label: baseUrl.host, baseUrl, probeUrl: new URL('/', baseUrl), isInternal: false }]
  })
  return [{ ...internal, probeUrl: new URL('/', internal.baseUrl) }, ...external]
}

/** Each API entry with a host of its own; a path alone is tried on every concrete page host. */
function buildApiRoutes(network: NetworkSettings, internal: WatchedRoute): WatchedRoute[] {
  const pageOrigins = listConcreteOrigins(network.frontendOrigins)
  const seen = new Set<string>()
  const routes: WatchedRoute[] = [{ ...internal, probeUrl: new URL(LIVENESS_PATH, internal.baseUrl) }]
  for (const endpoint of parseEndpointList(network.apiEntries)) {
    if (!isConcreteEndpoint(endpoint)) continue
    const origins = endpoint.origin ? [endpoint.origin] : pageOrigins
    for (const origin of origins) {
      const base = `${new URL(origin).origin}${endpoint.path === '/' ? '' : endpoint.path}`
      if (seen.has(base)) continue
      seen.add(base)
      routes.push({ label: base, baseUrl: new URL(origin), probeUrl: new URL(`${base}${LIVENESS_SUFFIX}`), isInternal: false })
    }
  }
  return routes
}

/** Each surface's routes once (same address = same route); wildcards and ranges cannot be called and are skipped. */
export function listWatchedRoutes(network: NetworkSettings, targetUrl: string): WatchedRoutes {
  const canonical = findPreferredOrigin(network.frontendOrigins)
  const baseUrl = new URL(targetUrl)
  const internal: WatchedRoute = { label: 'internal', baseUrl, probeUrl: baseUrl, hostHeader: canonical ? new URL(canonical).host : undefined, isInternal: true }
  return { pages: buildPageRoutes(network.frontendOrigins, internal), api: buildApiRoutes(network, internal) }
}
