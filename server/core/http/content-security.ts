import type { NetworkSettings } from '#shared/contracts/infrastructure'
import { DOCKER_INTERNAL_ORIGIN } from '#shared/network/cors'
import { listEndpointOrigins } from '#shared/network/endpoints'
import { ANY_ORIGIN, parseOriginEntry } from '#shared/network/origins'

/**
 * The page's Content-Security-Policy follows the addresses chosen in the setup: the API addresses may be called
 * (connect-src) and the photo addresses may be shown (img-src), besides the page's own origin. "*" entries add
 * nothing (they mean "the page's own host"); Docker's internal address is never reachable from a browser; address
 * ranges cannot be listed and a path entry counts as its origin.
 */
function listPolicySources(origins: readonly string[]): string[] {
  const sources = origins.flatMap((entry) => {
    const parsed = entry === ANY_ORIGIN || entry === DOCKER_INTERNAL_ORIGIN ? null : parseOriginEntry(entry)
    // Address ranges cannot be written in a policy (their pages reach the API through their own host's /api)
    if (!parsed || parsed.range) return []
    return [parsed.path ? entry.slice(0, -parsed.path.length) : entry]
  })
  return [...new Set(sources)]
}

function appendSources(directive: string, sources: readonly string[]): string {
  const [name = '', ...current] = directive.trim().split(/\s+/)
  const missing = sources.filter(source => !current.includes(source))
  return [name, ...current, ...missing].join(' ')
}

export function extendContentSecurityPolicy(policy: string, network: Pick<NetworkSettings, 'apiEntries' | 'cdnEntries'>): string {
  const apiSources = listPolicySources(listEndpointOrigins(network.apiEntries))
  const fileSources = listPolicySources(listEndpointOrigins(network.cdnEntries))
  // The files' hosts are also fetched (the animations of the assets bucket) and the service worker caches them
  const additions: Record<string, string[]> = { 'connect-src': [...new Set([...apiSources, ...fileSources])], 'img-src': fileSources, 'media-src': fileSources }
  return policy.split(';').map((directive) => {
    const name = directive.trim().split(/\s+/)[0] ?? ''
    const sources = additions[name]
    return sources?.length ? ` ${appendSources(directive, sources)}` : directive
  }).join(';').trim()
}

/** Photos on another site must be embeddable there; photos on the page's own host stay same-site only. */
export function choosePhotoResourcePolicy(network: Pick<NetworkSettings, 'cdnEntries'>): 'same-site' | 'cross-origin' {
  return listPolicySources(listEndpointOrigins(network.cdnEntries)).length ? 'cross-origin' : 'same-site'
}
