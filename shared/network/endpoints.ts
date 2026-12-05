import { isAddressInRanges, type AddressRange } from './address-ranges'
import { ANY_ORIGIN, isHostInOrigins, normalizeOriginEntry, parseOriginEntry, type ParsedOrigin } from './origins'
import { isPathInside, normalizeBasePath } from './paths'

/**
 * Where the API and the files answer: each entry is a host with a path ("https://api.example.com/v17",
 * "http://app:3000/v17", "https://cdn.example.com" = path "/"), or a path alone ("/v17", "/cdn"): on every host
 * that serves the pages. API entries are tried IN ORDER (the next when one does not answer); file entries are
 * picked at random, the same one for the same file. A file's address is <entry>/<bucket>/<key>.
 * Pure helpers shared by the browser (forms) and the server (routing, links, checks).
 */
export interface ParsedEndpoint {
  /** The written entry, normalised */
  entry: string
  /** null = the page's own host (an entry written as a path alone) */
  origin: string | null
  parsed: ParsedOrigin | null
  /** "/" or "/v17" */
  path: string
}

const MAX_ENTRY_LENGTH = 300

/** "Api.Example.com/V17/" → "https://api.example.com/v17"; "/cdn/" → "/cdn"; "https://cdn.x/" → "https://cdn.x". */
export function normalizeEndpointEntry(entry: string): string | null {
  const trimmed = entry.trim().toLowerCase()
  if (!trimmed || trimmed.length > MAX_ENTRY_LENGTH) return null
  if (trimmed.startsWith('/')) return normalizeBasePath(trimmed)
  if (trimmed === ANY_ORIGIN) return null
  return normalizeOriginEntry(trimmed)
}

export function parseEndpointEntry(entry: string): ParsedEndpoint | null {
  const normalized = normalizeEndpointEntry(entry)
  if (!normalized) return null
  if (normalized.startsWith('/')) return { entry: normalized, origin: null, parsed: null, path: normalized }
  const parsed = parseOriginEntry(normalized)
  if (!parsed) return null
  const origin = parsed.path ? normalized.slice(0, -parsed.path.length) : normalized
  return { entry: normalized, origin, parsed, path: parsed.path || '/' }
}

export function parseEndpointList(entries: readonly string[]): ParsedEndpoint[] {
  return entries.map(parseEndpointEntry).filter((endpoint): endpoint is ParsedEndpoint => endpoint !== null)
}

/** "/" + "assets" → "/assets"; "/cdn" + "assets" → "/cdn/assets". */
export function joinBucketPath(prepath: string, bucket: string): string {
  return prepath === '/' ? `/${bucket}` : `${prepath}/${bucket}`
}

/** One exact origin a browser can call or a link can name (no wildcard, no address range). */
export function isConcreteEndpoint(endpoint: ParsedEndpoint): boolean {
  return endpoint.origin === null || (!!endpoint.parsed && !endpoint.parsed.isWildcard && !endpoint.parsed.range)
}

/** Whether a request host ("api.example.com", "10.0.18.5:8080") is the endpoint's (a path alone: any page host). */
export function isHostOfEndpoint(host: string, endpoint: ParsedEndpoint, frontendOrigins: readonly string[]): boolean {
  if (endpoint.origin === null) return isHostInOrigins(host, frontendOrigins)
  return isHostInOrigins(host, [endpoint.origin])
}

/**
 * Whether two host patterns can name the same host ("*" names every host; a wildcard its subdomains; a range its
 * addresses; ports must agree when both name one). Cautious: when unsure, they can.
 */
export function canHostsOverlap(first: string, second: string): boolean {
  if (first === ANY_ORIGIN || second === ANY_ORIGIN) return true
  const one = parseOriginEntry(first)
  const other = parseOriginEntry(second)
  if (!one || !other) return true
  if (one.port && other.port && one.port !== other.port) return false
  const isNameCovered = (pattern: ParsedOrigin, name: string): boolean => {
    if (pattern.range) return isAddressInRanges(name, [pattern.range])
    return pattern.isWildcard ? name === pattern.hostname || name.endsWith(`.${pattern.hostname}`) : name === pattern.hostname
  }
  if (one.range && other.range) return checkRangesOverlap(one.range, other.range)
  return isNameCovered(one, other.hostname) || isNameCovered(other, one.hostname)
}

/** Two networks overlap when the shorter prefix holds the other's network address. */
function checkRangesOverlap(first: AddressRange, second: AddressRange): boolean {
  if (first.family !== second.family) return false
  const bits = BigInt(first.family === 4 ? 32 : 128)
  const prefix = BigInt(Math.min(first.prefixLength, second.prefixLength))
  const shift = bits - prefix
  return (first.network >> shift) === (second.network >> shift)
}

/** Whether two base paths share requests: equal, or one inside the other ("/" holds every path). */
export function arePathsOverlapping(first: string, second: string): boolean {
  return isPathInside(first, second) || isPathInside(second, first)
}

/** The hosts written in a list of entries (paths alone, which use the page hosts, add none). */
export function listEndpointOrigins(entries: readonly string[]): string[] {
  return [...new Set(parseEndpointList(entries).flatMap(endpoint => (endpoint.origin ? [endpoint.origin] : [])))]
}
