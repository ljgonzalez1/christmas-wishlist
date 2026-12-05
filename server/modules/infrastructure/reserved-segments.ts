import { listConfiguredSegments } from '#shared/network/path-claims'
import type { NetworkSettings, StorageBuckets } from '#shared/contracts/infrastructure'
import { getStorageBuckets } from '../storage/storage-config'
import { getNetworkSettings } from './network-settings-service'

/**
 * First path segments no member may be called, never a fixed list: the site's own pages, routes and files (read
 * from the code when it is built: nuxt.config listBuildSegments), and the first segments the API and the buckets
 * take on the page hosts now. Renaming a page in the code, or moving the API, updates it by itself.
 */
export function listBuildSegments(): string[] {
  return [...useRuntimeConfig().public.buildSegments]
}

export function listReservedSegments(network: NetworkSettings = getNetworkSettings(), buckets: StorageBuckets = getStorageBuckets()): string[] {
  return [...new Set([...listBuildSegments(), ...listConfiguredSegments(network, buckets)])].sort()
}
