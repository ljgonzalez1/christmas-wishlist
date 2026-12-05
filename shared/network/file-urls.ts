import type { BucketRole, StorageBuckets } from '../contracts/infrastructure'
import { isConcreteEndpoint, joinBucketPath, parseEndpointList, type ParsedEndpoint } from './endpoints'
import { isHostInOrigins } from './origins'

/**
 * The address of a stored file: <file entry>/<bucket>/<key>. With several entries one is picked at random, but
 * always the same for the same file (rendezvous hashing of entry + key): browsers cache each file once, the load
 * spreads, the server and the browser agree (no hydration mismatch) and adding an entry moves only a share of the
 * files. Only entries the page can load from count: an http one from an https page would be blocked (mixed
 * content) unless it is the only one.
 */
export interface FileAddressContext {
  cdnEntries: readonly string[]
  buckets: StorageBuckets
  /** The page that shows the file ("https://regalos.example.com"); null in e-mails (absolute addresses needed) */
  pageOrigin: string | null
  /** Used for entries written as a path alone when there is no page (e-mails, links) */
  siteOrigin: string
}

function hashText(text: string): number {
  let hash = 0x811C9DC5
  for (const character of text) {
    hash ^= character.charCodeAt(0)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash
}

function isUsableFrom(endpoint: ParsedEndpoint, pageOrigin: string | null): boolean {
  if (!isConcreteEndpoint(endpoint)) return pageOrigin !== null && isHostInOrigins(new URL(pageOrigin).host, endpoint.origin ? [endpoint.origin] : [])
  if (!pageOrigin || !endpoint.origin) return true
  return !(pageOrigin.startsWith('https:') && endpoint.origin.startsWith('http:'))
}

function pickEndpoint(endpoints: ParsedEndpoint[], key: string): ParsedEndpoint | null {
  let best: ParsedEndpoint | null = null
  let bestScore = -1
  for (const endpoint of endpoints) {
    const score = hashText(`${endpoint.entry}|${key}`)
    if (score > bestScore) [best, bestScore] = [endpoint, score]
  }
  return best
}

/** The base of a file's address on a given entry, absolute unless it is on the page's own host. */
function buildEntryBase(endpoint: ParsedEndpoint, bucket: string, context: FileAddressContext): string {
  const path = joinBucketPath(endpoint.path, bucket)
  if (endpoint.origin === null) return context.pageOrigin ? path : `${context.siteOrigin}${path}`
  const isPageHost = context.pageOrigin !== null && isHostInOrigins(new URL(context.pageOrigin).host, [endpoint.origin])
  if (isPageHost) return path
  return `${new URL(endpoint.origin).origin}${path}`
}

/** "<entry>/<bucket>/<key>"; the key's segments are kept as they are (keys are URL-safe by construction). */
export function buildFileUrl(role: BucketRole, key: string, context: FileAddressContext): string {
  const endpoints = parseEndpointList(context.cdnEntries)
  const usable = endpoints.filter(endpoint => isUsableFrom(endpoint, context.pageOrigin))
  const chosen = pickEndpoint(usable.length ? usable : endpoints.filter(isConcreteEndpoint), `${role}/${key}`)
  const bucket = context.buckets[role]
  if (!chosen) return `${context.pageOrigin ? '' : context.siteOrigin}/${bucket}/${key}`
  return `${buildEntryBase(chosen, bucket, context)}/${key}`
}

/** Every address prefix a bucket answers at for a page ("/cdn/gifts/", "https://cdn.example.com/gifts/"). */
export function listBucketPrefixes(role: BucketRole, context: FileAddressContext): string[] {
  const endpoints = parseEndpointList(context.cdnEntries).filter(endpoint => isConcreteEndpoint(endpoint) || isUsableFrom(endpoint, context.pageOrigin))
  return [...new Set(endpoints.map(endpoint => `${buildEntryBase(endpoint, context.buckets[role], context)}/`))]
}
