import type { ClientNetwork } from '#shared/contracts/settings'
import { getStorageBuckets } from '../storage/storage-config'
import { getNetworkSettings } from './network-settings-service'
import { listReservedSegments } from './reserved-segments'

/** What the browser needs to reach the API and the files, and to build the member's own paths. */
export function buildClientNetwork(): ClientNetwork {
  const network = getNetworkSettings()
  const buckets = getStorageBuckets()
  return {
    apiEntries: network.apiEntries,
    cdnEntries: network.cdnEntries,
    buckets,
    userPathTemplate: network.userPathTemplate,
    reservedSegments: listReservedSegments(network, buckets),
    cookieDomain: network.cookieDomain,
  }
}
