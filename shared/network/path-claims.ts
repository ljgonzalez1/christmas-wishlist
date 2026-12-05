import type { BucketRole, NetworkSettings, StorageBuckets } from '../contracts/infrastructure'
import { BUCKET_ROLES } from '../contracts/infrastructure'
import { canHostsOverlap, joinBucketPath, parseEndpointEntry, type ParsedEndpoint } from './endpoints'

/**
 * What each part of the network claims: a base path on some hosts, for the API or for one bucket. Used by the
 * checks (no two things at the same address), the reserved names and robots.txt.
 */
export interface PathClaim {
  owner: 'api' | BucketRole
  /** The list and position it comes from, for the form errors */
  field: 'apiEntries' | 'cdnEntries'
  index: number
  /** Host patterns ("*" = any); a path alone claims every page host */
  hosts: string[]
  path: string
}

type ClaimNetwork = Pick<NetworkSettings, 'frontendOrigins' | 'apiEntries' | 'cdnEntries'>

/** The hosts an endpoint answers on: its own, or every page host for a path alone. */
function listEndpointHosts(endpoint: ParsedEndpoint, frontendOrigins: readonly string[]): string[] {
  return endpoint.origin === null ? [...frontendOrigins] : [endpoint.origin]
}

export function listPathClaims(network: ClaimNetwork, buckets: StorageBuckets): PathClaim[] {
  const claims: PathClaim[] = []
  network.apiEntries.forEach((entry, index) => {
    const endpoint = parseEndpointEntry(entry)
    if (endpoint) claims.push({ owner: 'api', field: 'apiEntries', index, hosts: listEndpointHosts(endpoint, network.frontendOrigins), path: endpoint.path })
  })
  network.cdnEntries.forEach((entry, index) => {
    const endpoint = parseEndpointEntry(entry)
    if (!endpoint) return
    for (const role of BUCKET_ROLES) {
      claims.push({ owner: role, field: 'cdnEntries', index, hosts: listEndpointHosts(endpoint, network.frontendOrigins), path: joinBucketPath(endpoint.path, buckets[role]) })
    }
  })
  return claims
}

export function hasSharedHost(claim: PathClaim, hosts: readonly string[]): boolean {
  return claim.hosts.some(first => hosts.some(second => canHostsOverlap(first, second)))
}

/** The first segment of a path ("/v17/x" → "v17"), or null for "/". */
export function readFirstSegment(path: string): string | null {
  return path.split('/').find(Boolean) ?? null
}

/** The claims that can land on a page host (robots.txt, reserved names). */
export function listPageHostClaims(network: ClaimNetwork, buckets: StorageBuckets): PathClaim[] {
  return listPathClaims(network, buckets).filter(claim => hasSharedHost(claim, network.frontendOrigins))
}

/**
 * The first segments the network's own paths take on the page hosts ("/v17" → "v17", "/cdn/assets" → "cdn"):
 * together with the build's, no member may be called like one (a page "/<username>" would be hidden).
 */
export function listConfiguredSegments(network: ClaimNetwork, buckets: StorageBuckets): string[] {
  const segments = new Set<string>()
  for (const claim of listPageHostClaims(network, buckets)) {
    const segment = readFirstSegment(claim.path)
    if (segment) segments.add(segment)
  }
  return [...segments]
}
