import type { NetworkSettings } from '../contracts/infrastructure'
import { isConcreteEndpoint, parseEndpointList, type ParsedEndpoint } from './endpoints'
import { isHostInOrigins } from './origins'

/**
 * Where the browser sends API requests: the API entries IN THE ORDER the admin wrote them (the next one when one
 * does not answer, see services/api/api-client), leaving out the ones this page cannot reach. An entry on this
 * page's own host (a path alone, or its host written out) is called by its path: no CORS at all. Server rendering
 * always calls its own internal path.
 */
export interface PageAddress {
  host: string
  origin: string
}

/**
 * Whether this browser can call an address at all: from an https page an http address is blocked (mixed content),
 * and a name without a dot (Docker's "http://app:3000") only resolves inside the server's own network.
 */
export function isReachableFromPage(origin: string, page: PageAddress): boolean {
  const target = new URL(origin)
  if (page.origin.startsWith('https:') && target.protocol === 'http:') return false
  const isBareName = (hostname: string): boolean => !hostname.includes('.') && !hostname.includes(':') && hostname !== 'localhost'
  return !isBareName(target.hostname) || isBareName(new URL(page.origin).hostname)
}

function joinOriginPath(origin: string, path: string): string {
  return path === '/' ? origin : `${origin}${path}`
}

/**
 * Whether the session cookie set through one host also reaches the other: the same host, or both inside the
 * session domain chosen in the setup (".example.com"). When it does not, signing in through the API's host hands
 * the session over to the page's own host as well (server/routes/auth/handoff.post.ts), so the pages' server
 * rendering sees it too.
 */
export function isSessionShared(pageHostname: string, apiHostname: string, cookieDomain: string): boolean {
  if (pageHostname === apiHostname) return true
  const domain = cookieDomain.replace(/^\./, '').toLowerCase()
  if (!domain) return false
  const isInside = (hostname: string): boolean => hostname === domain || hostname.endsWith(`.${domain}`)
  return isInside(pageHostname) && isInside(apiHostname)
}

/** "a.example.com" and "b.example.com" are one site (the last two labels; an address is its own site). */
function readSite(hostname: string): string {
  if (/^[\d.]+$/.test(hostname) || hostname.includes(':')) return hostname
  return hostname.split('.').slice(-2).join('.')
}

/**
 * The entries in priority order. An entry on another site (a page at http://10.0.18.5 calling
 * https://api.example.com) cannot carry the session cookie in today's browsers, so it is left out when some entry
 * of the page's own site exists; with none, every reachable entry stays.
 */
export function listApiBases(network: Pick<NetworkSettings, 'apiEntries'>, page: PageAddress): string[] {
  const all = listReachableBases(network, page)
  const pageSite = readSite(new URL(page.origin).hostname)
  const sameSite = all.filter(base => base.startsWith('/') || readSite(new URL(base).hostname) === pageSite)
  return sameSite.length ? sameSite : all
}

function listReachableBases(network: Pick<NetworkSettings, 'apiEntries'>, page: PageAddress): string[] {
  const bases: string[] = []
  for (const endpoint of parseEndpointList(network.apiEntries)) {
    if (endpoint.origin === null || isHostInOrigins(page.host, [endpoint.origin])) {
      // On this page's host: by path ("/" there would be the pages, which the checks never allow)
      if (endpoint.path !== '/') bases.push(endpoint.path)
      continue
    }
    if (!isConcreteEndpoint(endpoint) || !isReachableFromPage(endpoint.origin, page)) continue
    bases.push(joinOriginPath(new URL(endpoint.origin).origin, endpoint.path))
  }
  return [...new Set(bases)]
}

/**
 * Whether some page could call this API entry: a path alone (on the page's own host) or a concrete address whose
 * name resolves outside Docker's network ("http://app:3000" only serves the app's own containers).
 */
export function isBrowserReachableEndpoint(endpoint: ParsedEndpoint): boolean {
  if (endpoint.origin === null) return endpoint.path !== '/'
  if (!isConcreteEndpoint(endpoint)) return true
  const hostname = new URL(endpoint.origin).hostname
  return hostname.includes('.') || hostname.includes(':') || hostname === 'localhost'
}
