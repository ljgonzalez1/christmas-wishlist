import type { BucketRole, NetworkSettings, StorageBuckets } from '../contracts/infrastructure'
import { BUCKET_ROLES } from '../contracts/infrastructure'
import { PAGE_PATHS } from '../constants/routes'
import { LANGUAGES } from '../i18n/locale-codes'
import { createDeferredMessage } from '../i18n/deferred-messages'
import { isBrowserReachableEndpoint, isSessionShared } from './api-bases'
import { arePathsOverlapping, canHostsOverlap, isConcreteEndpoint, normalizeEndpointEntry, parseEndpointList } from './endpoints'
import { ANY_ORIGIN, normalizeOriginEntry, parseOriginEntry } from './origins'
import { listPathClaims, readFirstSegment, hasSharedHost } from './path-claims'

/**
 * Everything that would make two things answer at the same address, checked with the paths the build itself uses
 * (`buildSegments`: the site's pages, routes and files, read from the code when it is built, never a fixed list):
 * - the pages always live at "/" of their hosts, so an API or a bucket there needs a path, and its first segment
 *   cannot be one the site's pages or files (or the members' own pages) use;
 * - on hosts that can be the same, no API path and no bucket path may hold another (equal or one inside the other);
 * - every list says each thing once ("https://x:443" and "https://x" are the same);
 * - the four buckets have valid, different names;
 * - at least one API entry a browser can call, and at least one file entry a page can load from.
 */
export const NETWORK_PROBLEM_CODES = [
  'invalidEntry', 'duplicateEntry', 'entryRequired', 'frontendPath', 'rootOnPageHost', 'pathOverlap', 'pathReserved',
  'userPathTaken', 'memberNameTaken', 'bucketInvalid', 'bucketRepeated', 'noBrowserApi', 'noUsableFiles', 'apiSessionUnshared',
] as const
export type NetworkProblemCode = typeof NETWORK_PROBLEM_CODES[number]

export interface NetworkProblem {
  field: 'frontendOrigins' | 'apiEntries' | 'cdnEntries' | 'buckets' | 'userPathTemplate'
  index: number | null
  code: NetworkProblemCode
  /** The paths, buckets or segments involved, for the message */
  detail: string
}

type CheckedNetwork = Pick<NetworkSettings, 'frontendOrigins' | 'apiEntries' | 'cdnEntries' | 'userPathTemplate'> & Partial<Pick<NetworkSettings, 'cookieDomain'>>

/** S3 bucket rules that are also a safe path segment: 3–63 of [a-z0-9-], no leading or trailing hyphen. */
export const BUCKET_NAME_PATTERN = /^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/

export function findBucketProblems(buckets: StorageBuckets): NetworkProblem[] {
  const problems: NetworkProblem[] = []
  const seen = new Map<string, BucketRole>()
  for (const role of BUCKET_ROLES) {
    const name = buckets[role]
    if (!BUCKET_NAME_PATTERN.test(name)) problems.push({ field: 'buckets', index: BUCKET_ROLES.indexOf(role), code: 'bucketInvalid', detail: name || role })
    const earlier = seen.get(name)
    if (earlier) problems.push({ field: 'buckets', index: BUCKET_ROLES.indexOf(role), code: 'bucketRepeated', detail: `${earlier} = ${role} (${name})` })
    seen.set(name, role)
  }
  return problems
}

function findListProblems(field: 'frontendOrigins' | 'apiEntries' | 'cdnEntries', entries: readonly string[]): NetworkProblem[] {
  const problems: NetworkProblem[] = []
  if (entries.length === 0) problems.push({ field, index: null, code: 'entryRequired', detail: '' })
  const seen = new Set<string>()
  entries.forEach((entry, index) => {
    const normalized = field === 'frontendOrigins' ? (entry === ANY_ORIGIN ? ANY_ORIGIN : normalizeOriginEntry(entry)) : normalizeEndpointEntry(entry)
    if (!normalized) {
      problems.push({ field, index, code: 'invalidEntry', detail: entry })
      return
    }
    if (field === 'frontendOrigins' && normalized !== ANY_ORIGIN && parseOriginEntry(normalized)?.path) problems.push({ field, index, code: 'frontendPath', detail: entry })
    if (seen.has(normalized)) problems.push({ field, index, code: 'duplicateEntry', detail: normalized })
    seen.add(normalized)
  })
  return problems
}

/** The segments a user path template's first part may take ("me" of "/me/${USERNAME}/" is the own list's page). */
function findTemplateProblems(network: CheckedNetwork, buildSegments: readonly string[], configured: ReadonlySet<string>): NetworkProblem[] {
  const first = readFirstSegment(network.userPathTemplate)
  if (!first) return []
  const ownListSegment = readFirstSegment(PAGE_PATHS.myList)
  const candidates = first === '${LANGUAGE}' ? [...LANGUAGES] : first.startsWith('${') ? [] : [first]
  const problems: NetworkProblem[] = []
  for (const segment of candidates) {
    if (configured.has(segment)) problems.push({ field: 'userPathTemplate', index: null, code: 'userPathTaken', detail: `/${segment}` })
    else if (buildSegments.includes(segment) && segment !== ownListSegment) problems.push({ field: 'userPathTemplate', index: null, code: 'pathReserved', detail: `/${segment}` })
  }
  return problems
}

/**
 * Page hosts whose session no API entry carries (no path alone, no entry on that host, no session domain covering
 * both): not an error — signing in there hands the session over to the page's own host (server/routes/auth/
 * handoff.post.ts) — but one more round trip, so the start-up log mentions them.
 */
export function findUnsharedSessionHosts(network: CheckedNetwork): NetworkProblem[] {
  const endpoints = parseEndpointList(network.apiEntries).filter(endpoint => isBrowserReachableEndpoint(endpoint))
  if (endpoints.some(endpoint => endpoint.origin === null)) return []
  const problems: NetworkProblem[] = []
  for (const host of network.frontendOrigins) {
    if (host === ANY_ORIGIN) continue
    const page = parseOriginEntry(host)
    if (!page) continue
    const isCarried = endpoints.some((endpoint) => {
      if (!endpoint.origin) return true
      if (canHostsOverlap(host, endpoint.origin)) return true
      const api = endpoint.parsed
      return !!api && !page.isWildcard && !page.range && !api.isWildcard && !api.range && isSessionShared(page.hostname, api.hostname, network.cookieDomain ?? '')
    })
    if (!isCarried) problems.push({ field: 'apiEntries', index: null, code: 'apiSessionUnshared', detail: host })
  }
  return problems
}

function findReachabilityProblems(network: CheckedNetwork): NetworkProblem[] {
  const problems: NetworkProblem[] = []
  if (!parseEndpointList(network.apiEntries).some(endpoint => isBrowserReachableEndpoint(endpoint))) problems.push({ field: 'apiEntries', index: null, code: 'noBrowserApi', detail: '' })
  if (!parseEndpointList(network.cdnEntries).some(isConcreteEndpoint)) problems.push({ field: 'cdnEntries', index: null, code: 'noUsableFiles', detail: '' })
  return problems
}

export function findNetworkProblems(network: CheckedNetwork, buckets: StorageBuckets, buildSegments: readonly string[]): NetworkProblem[] {
  const problems = [
    ...findListProblems('frontendOrigins', network.frontendOrigins),
    ...findListProblems('apiEntries', network.apiEntries),
    ...findListProblems('cdnEntries', network.cdnEntries),
    ...findBucketProblems(buckets),
  ]
  if (problems.length) return problems
  const claims = listPathClaims(network, buckets)
  const configured = new Set<string>()
  for (const claim of claims) {
    if (!hasSharedHost(claim, network.frontendOrigins)) continue
    const segment = readFirstSegment(claim.path)
    if (!segment) problems.push({ field: claim.field, index: claim.index, code: 'rootOnPageHost', detail: claim.path })
    else if (buildSegments.includes(segment)) problems.push({ field: claim.field, index: claim.index, code: 'pathReserved', detail: `/${segment}` })
    else configured.add(segment)
  }
  for (const [position, claim] of claims.entries()) {
    for (const other of claims.slice(position + 1)) {
      // The same API written twice on hosts that overlap is a repetition the lists already refuse; different owners clash
      if (claim.owner === other.owner && claim.field === other.field) continue
      if (!arePathsOverlapping(claim.path, other.path) || !hasSharedHost(claim, other.hosts)) continue
      problems.push({ field: other.field, index: other.index, code: 'pathOverlap', detail: `${claim.path} (${claim.owner}) ↔ ${other.path} (${other.owner})` })
    }
  }
  problems.push(...findTemplateProblems(network, buildSegments, configured), ...findReachabilityProblems(network))
  return deduplicateProblems(problems)
}

function deduplicateProblems(problems: NetworkProblem[]): NetworkProblem[] {
  const seen = new Set<string>()
  return problems.filter((problem) => {
    const key = `${problem.field}|${problem.index}|${problem.code}|${problem.detail}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

/** As form errors: "network.apiEntries" → deferred message (the first problem of each field wins). */
export function describeNetworkProblems(problems: readonly NetworkProblem[], prefix = 'network.'): Record<string, string> {
  const errors: Record<string, string> = {}
  for (const problem of problems) {
    const field = problem.field === 'buckets' ? `buckets.${BUCKET_ROLES[problem.index ?? 0]}` : `${prefix}${problem.field}`
    errors[field] ??= createDeferredMessage(`validation.network.${problem.code}`, { detail: problem.detail, position: problem.index === null ? '' : String(problem.index + 1) })
  }
  return errors
}
