import { isAddressInRanges, parseAddressRanges, type AddressRange } from './address-ranges'

/**
 * Origin lists as the setup stores them: "https://host[:port]", "https://*.domain" (any subdomain), an address
 * range "http://10.0.18.0/24[:port]" (any address of the network), any of them with a path for the API or the
 * photos ("https://example.com/s3": that surface also answers there on that host), or "*" (any origin). Pure
 * helpers shared by the browser (forms) and the server (hosts, CORS, links).
 */
export const ANY_ORIGIN = '*'

const HOST_NAME = '(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\\.)*[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?'
const IPV4_RANGE = '\\d{1,3}(?:\\.\\d{1,3}){3}\\/\\d{1,2}'
const IPV6 = '\\[[0-9a-f:.]+\\](?:\\/\\d{1,3})?'
const ORIGIN_PATTERN = new RegExp(`^(https?):\\/\\/(\\*\\.)?(${IPV4_RANGE}|${IPV6}|${HOST_NAME})(?::(\\d{1,5}))?((?:\\/[a-z0-9._~-]+)+)?$`)
const MAX_ORIGIN_LENGTH = 300
const DEFAULT_PORTS = { http: '80', https: '443' } as const

export interface ParsedOrigin {
  protocol: 'http' | 'https'
  /** true for "https://*.example.com" */
  isWildcard: boolean
  hostname: string
  port: string
  /** An address range ("10.0.18.0/24"): any address inside it; null for a name or a single address */
  range: AddressRange | null
  /** "/s3" for "https://example.com/s3"; "" for a whole host */
  path: string
}

/** "App.Example.com/" → "https://app.example.com" (scheme added when missing, trailing "/" dropped). Null when invalid. */
export function normalizeOriginEntry(entry: string): string | null {
  const trimmed = entry.trim().toLowerCase().replace(/\/+$/, '')
  if (trimmed === ANY_ORIGIN) return ANY_ORIGIN
  if (!trimmed || trimmed.length > MAX_ORIGIN_LENGTH) return null
  const withScheme = /^[a-z]+:\/\//.test(trimmed) ? trimmed : `https://${trimmed}`
  const parsed = parseOriginEntry(withScheme)
  return parsed ? dropDefaultPort(withScheme, parsed) : null
}

/** A host for the pages ("*", a name, a wildcard or a range): never a path, the pages always live at "/". */
export function normalizeHostEntry(entry: string): string | null {
  const normalized = normalizeOriginEntry(entry)
  if (!normalized || normalized === ANY_ORIGIN) return normalized
  return parseOriginEntry(normalized)?.path ? null : normalized
}

/** "https://x:443" is "https://x" (and "http://x:80" is "http://x"): one way to write each, so repetitions show. */
function dropDefaultPort(entry: string, parsed: ParsedOrigin): string {
  const isDefault = (parsed.protocol === 'https' && parsed.port === '443') || (parsed.protocol === 'http' && parsed.port === '80')
  if (!isDefault) return entry
  const end = entry.length - parsed.path.length
  const portText = `:${parsed.port}`
  return entry.slice(end - portText.length, end) === portText ? `${entry.slice(0, end - portText.length)}${entry.slice(end)}` : entry
}

export function parseOriginEntry(entry: string): ParsedOrigin | null {
  const match = ORIGIN_PATTERN.exec(entry)
  if (!match) return null
  const port = match[4] ?? ''
  if (port && (Number(port) < 1 || Number(port) > 65535)) return null
  const host = (match[3] ?? '').replace(/^\[|\](?=\/|$)/g, '')
  let range: AddressRange | null = null
  if (host.includes('/')) {
    if (match[2]) return null
    const { ranges, invalid } = parseAddressRanges([host])
    if (invalid.length || !ranges[0]) return null
    range = ranges[0]
  }
  return { protocol: match[1] as 'http' | 'https', isWildcard: !!match[2], hostname: host, port, range, path: match[5] ?? '' }
}

/** A port as compared: the protocol's default when none is written ("http://x" is port 80). */
function readEffectivePort(port: string, protocol: 'http' | 'https' | null): string {
  return port || (protocol ? DEFAULT_PORTS[protocol] : '')
}

/** Whether a hostname (no port) is the entry's name, one of its subdomains or inside its address range. */
export function isHostnameInParsedEntry(hostname: string, parsed: ParsedOrigin): boolean {
  const bare = hostname.replace(/^\[|\]$/g, '')
  if (parsed.range) return isAddressInRanges(bare, [parsed.range])
  if (!parsed.isWildcard) return bare === parsed.hostname
  return bare.endsWith(`.${parsed.hostname}`) && bare.length > parsed.hostname.length + 1
}

/** Whether "host[:port]" (as a browser sends it) belongs to a whole-host entry of the list (path entries aside). */
export function isHostInOrigins(host: string, origins: readonly string[]): boolean {
  return origins.some(entry => isHostInEntry(host, entry))
}

/** The paths path entries give this host ("https://example.com/s3" → "/s3"), for the API and the photos. */
export function listHostPaths(host: string, origins: readonly string[]): string[] {
  return origins.flatMap((entry) => {
    const parsed = entry === ANY_ORIGIN ? null : parseOriginEntry(entry)
    return parsed?.path && isHostMatching(host, parsed) ? [parsed.path] : []
  })
}

function splitHost(host: string): { hostname: string, port: string } {
  const lower = host.trim().toLowerCase()
  const bracketed = /^\[([^\]]+)\](?::(\d+))?$/.exec(lower)
  if (bracketed) return { hostname: bracketed[1] ?? '', port: bracketed[2] ?? '' }
  const parts = lower.split(':')
  return parts.length === 2 ? { hostname: parts[0] ?? '', port: parts[1] ?? '' } : { hostname: lower, port: '' }
}

/**
 * A host matches by name or address range, and by port when the entry names one (a Host header without port is
 * the scheme's default: "10.0.18.5" is port 80 for "http://10.0.18.0/24:80"; the scheme is the proxy's business).
 */
function isHostMatching(host: string, parsed: ParsedOrigin): boolean {
  const { hostname, port } = splitHost(host)
  if (parsed.port && parsed.port !== readEffectivePort(port, parsed.protocol)) return false
  return isHostnameInParsedEntry(hostname, parsed)
}

export function isHostInEntry(host: string, entry: string): boolean {
  if (entry === ANY_ORIGIN) return true
  const parsed = parseOriginEntry(entry)
  return !!parsed && !parsed.path && isHostMatching(host, parsed)
}

/** Whether a browser origin ("http://10.0.18.5") is inside an entry (scheme, port with defaults, name or range). */
export function isOriginInParsedEntry(origin: URL, parsed: ParsedOrigin): boolean {
  if (`${parsed.protocol}:` !== origin.protocol) return false
  const protocol = parsed.protocol
  if (readEffectivePort(parsed.port, protocol) !== readEffectivePort(origin.port, protocol)) return false
  return isHostnameInParsedEntry(origin.hostname, parsed)
}

/** One exact origin: no wildcard, no address range and no path. */
function isConcreteEntry(entry: string): boolean {
  const parsed = entry === ANY_ORIGIN ? null : parseOriginEntry(entry)
  return !!parsed && !parsed.isWildcard && !parsed.range && !parsed.path
}

/** Names only a local network or this machine knows (never the address of a site people open from outside). */
const LOCAL_NAME_SUFFIX = /(?:^|\.)(?:localhost|local|lan|home|internal|intranet|corp|home\.arpa|localdomain)$/

/**
 * Whether an exact origin is a public site address, the kind e-mails and shared links can carry: a domain name with
 * a dot, not an IP address, not "localhost" and not a local-network name (".local", ".lan", ".internal"…).
 */
export function isPublicOrigin(origin: string): boolean {
  const parsed = parseOriginEntry(origin)
  if (!parsed || parsed.isWildcard || parsed.range || parsed.path) return false
  const host = parsed.hostname
  if (!host.includes('.') || host.includes(':') || /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)) return false
  return !LOCAL_NAME_SUFFIX.test(host)
}

/** The first entry that names one exact origin ("https://app.example.com"), for links. */
export function findFirstConcreteOrigin(origins: readonly string[]): string | null {
  return origins.find(isConcreteEntry) ?? null
}

/** The exact entry best suited for links: the first public address (https first), else the first exact one. */
export function findPreferredOrigin(origins: readonly string[]): string | null {
  const concrete = origins.filter(isConcreteEntry)
  const publicOrigins = concrete.filter(isPublicOrigin)
  return publicOrigins.find(origin => origin.startsWith('https://')) ?? publicOrigins[0] ?? concrete[0] ?? null
}

/** Exact origins only (no "*", wildcards, address ranges or path entries), without repetitions, in order. */
export function listConcreteOrigins(origins: readonly string[]): string[] {
  return [...new Set(origins.filter(isConcreteEntry))]
}

/** Lists without duplicates, keeping the order of first appearance. */
export function mergeOriginLists(...lists: readonly (readonly string[])[]): string[] {
  return [...new Set(lists.flat())]
}

/** ".example.com" when the concrete names are siblings under one parent of two labels or more; else "". */
export function findSharedParentDomain(origins: readonly string[]): string {
  const hosts = [...new Set(listConcreteOrigins(origins).map(origin => new URL(origin).hostname))].filter(host => host.includes('.') && !/^[\d.]+$/.test(host))
  if (hosts.length < 2) return ''
  const labelLists = hosts.map(host => host.split('.').reverse())
  const [first = []] = labelLists
  const sharedCount = first.findIndex((label, index) => labelLists.some(labels => labels[index] !== label))
  const shared = first.slice(0, sharedCount === -1 ? first.length : sharedCount)
  return shared.length >= 2 ? `.${shared.reverse().join('.')}` : ''
}

/**
 * The sender used when none is set: "no-reply@" the site's name. An IP address or a single-label name ("localhost")
 * is not a valid mail domain, so those use "localhost.localdomain".
 */
export function buildDefaultSenderFor(hostname: string): string {
  const isAddress = /^[\d.]+$|^\[/.test(hostname) || !hostname.includes('.')
  return `no-reply@${isAddress ? 'localhost.localdomain' : hostname}`
}
