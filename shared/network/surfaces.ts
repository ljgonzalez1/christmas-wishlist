import type { NetworkSettings, StorageBuckets, Surface } from '../contracts/infrastructure'
import { BUCKET_ROLES } from '../contracts/infrastructure'
import { isHostOfEndpoint, joinBucketPath, parseEndpointList } from './endpoints'
import { INTERNAL_API_BASE, INTERNAL_API_PREFIX, INTERNAL_CDN_PREFIX } from './internal-paths'
import { isHostInOrigins } from './origins'
import { isPathInside } from './paths'

/**
 * Which surface a request is for, from its host and path. The API answers at each of its entries
 * ("https://api.example.com/v17", "/v17" on every page host) and each bucket at <file entry>/<bucket>; the longest
 * matching base wins, and the request is renamed to the app's own internal routes (/_api/v1/… and /_cdn/<role>/…).
 * Everything else on a page host is a page. The internal paths themselves are only for the app's own processes
 * (see server/plugins/00.public-paths): `isInternal` tells the caller a request named them directly.
 */
export interface SurfaceMatch {
  surface: Surface | null
  /** The path the app's own routes understand (/_api/v1/…, /_cdn/<role>/… or the page path) */
  internalPath: string
  isInternal: boolean
}

interface Candidate {
  surface: Surface
  base: string
  internal: string
}

export function isInternalPath(path: string): boolean {
  return isPathInside(path, INTERNAL_API_PREFIX) || isPathInside(path, INTERNAL_CDN_PREFIX)
}

function translatePath(path: string, publicBase: string, internalBase: string): string {
  const rest = publicBase === '/' ? path : path.slice(publicBase.length)
  if (!rest || rest === '/') return internalBase
  return `${internalBase}${rest.startsWith('/') ? rest : `/${rest}`}`
}

function listCandidates(network: Pick<NetworkSettings, 'frontendOrigins' | 'apiEntries' | 'cdnEntries'>, buckets: StorageBuckets, roles: readonly string[], host: string, path: string): Candidate[] {
  const candidates: Candidate[] = []
  for (const endpoint of parseEndpointList(network.apiEntries)) {
    if (isHostOfEndpoint(host, endpoint, network.frontendOrigins) && isPathInside(path, endpoint.path)) {
      candidates.push({ surface: 'api', base: endpoint.path, internal: INTERNAL_API_BASE })
    }
  }
  for (const endpoint of parseEndpointList(network.cdnEntries)) {
    if (!isHostOfEndpoint(host, endpoint, network.frontendOrigins)) continue
    for (const role of BUCKET_ROLES) {
      if (!roles.includes(role)) continue
      const base = joinBucketPath(endpoint.path, buckets[role])
      if (isPathInside(path, base)) candidates.push({ surface: 'cdn', base, internal: `${INTERNAL_CDN_PREFIX}/${role}` })
    }
  }
  return candidates
}

/** `roles`: the buckets that exist yet (before the setup, only the assets'). */
export function classifyRequest(
  network: Pick<NetworkSettings, 'frontendOrigins' | 'apiEntries' | 'cdnEntries'>,
  buckets: StorageBuckets,
  host: string,
  path: string,
  roles: readonly string[] = BUCKET_ROLES,
): SurfaceMatch {
  if (isPathInside(path, INTERNAL_API_PREFIX)) return { surface: 'api', internalPath: path, isInternal: true }
  if (isPathInside(path, INTERNAL_CDN_PREFIX)) return { surface: 'cdn', internalPath: path, isInternal: true }
  const best = listCandidates(network, buckets, roles, host, path).sort((first, second) => second.base.length - first.base.length)[0]
  if (best) return { surface: best.surface, internalPath: translatePath(path, best.base, best.internal), isInternal: false }
  return { surface: isHostInOrigins(host, network.frontendOrigins) ? 'frontend' : null, internalPath: path, isInternal: false }
}
