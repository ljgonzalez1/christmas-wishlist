import type { NetworkSettings } from '../contracts/infrastructure'
import { isAddressInRanges, parseAddressRanges } from './address-ranges'
import { listEndpointOrigins } from './endpoints'
import { ANY_ORIGIN, isOriginInParsedEntry, mergeOriginLists, parseOriginEntry } from './origins'

/**
 * Which browser origins may call the API from another origin. "auto" is derived from the frontend and photo
 * addresses plus Docker's internal address and address pools; "custom" is that list edited by hand; "any" is "*".
 * An entry is "*", an origin ("https://app.example.com"), a wildcard origin ("https://*.example.com"), or an
 * address range / word ("172.16.0.0/12", "docker", "private") matched against origins written as IP addresses.
 */
export const DOCKER_INTERNAL_ORIGIN = 'http://app:3000'
const DOCKER_POOLS_ENTRY = 'docker'

export function buildAutomaticCorsOrigins(network: Pick<NetworkSettings, 'frontendOrigins' | 'cdnEntries'>): string[] {
  if (network.frontendOrigins.includes(ANY_ORIGIN)) return [ANY_ORIGIN]
  return mergeOriginLists(network.frontendOrigins, listEndpointOrigins(network.cdnEntries), [DOCKER_INTERNAL_ORIGIN, DOCKER_POOLS_ENTRY])
}

/** The list in force for a configuration. */
export function resolveCorsOrigins(network: Pick<NetworkSettings, 'corsMode' | 'corsOrigins' | 'frontendOrigins' | 'cdnEntries'>): string[] {
  if (network.corsMode === 'any') return [ANY_ORIGIN]
  return network.corsMode === 'custom' ? network.corsOrigins : buildAutomaticCorsOrigins(network)
}

function isOriginInEntry(origin: URL, entry: string): boolean {
  const parsed = parseOriginEntry(entry)
  if (parsed) return isOriginInParsedEntry(origin, parsed)
  const { ranges } = parseAddressRanges([entry])
  return ranges.length > 0 && isAddressInRanges(origin.hostname.replace(/^\[|\]$/g, ''), ranges)
}

/** "*" when anyone may call, the origin itself when it is listed, or null. */
export function matchCorsOrigin(origin: string, entries: readonly string[]): string | null {
  if (entries.includes(ANY_ORIGIN)) return ANY_ORIGIN
  let url: URL
  try {
    url = new URL(origin)
  }
  catch {
    return null
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
  return entries.some(entry => isOriginInEntry(url, entry)) ? url.origin.toLowerCase() : null
}

/** Whether an entry of a custom CORS list can be understood. */
export function isValidCorsEntry(entry: string): boolean {
  return entry === ANY_ORIGIN || parseOriginEntry(entry) !== null || parseAddressRanges([entry]).invalid.length === 0
}
