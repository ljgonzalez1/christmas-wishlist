import { TUNING } from '#shared/config/tuning'
import type { H3Event } from 'h3'
import { isHostInOrigins } from '#shared/network/origins'
import { listEndpointOrigins } from '#shared/network/endpoints'
import { getNetworkSettings } from '#server/modules/infrastructure/network-settings-service'
import { resolveForwardedRequest } from './forwarding'

/**
 * Proxy-aware host checks: X-Forwarded-Host is only believed from a trusted proxy of that surface. Accepted hosts
 * are those of the frontend, the API and the photos (before the setup is complete: any host).
 */
const MAX_HOST_LENGTH = TUNING.serverCoreHttpHosts.MAX_HOST_LENGTH

/** "host[:port]" as the browser sent it to the first hop (no proxy interpretation). */
export function getRawRequestHost(event: H3Event): string {
  return (getRequestHeader(event, 'host') ?? '').trim().toLowerCase().slice(0, MAX_HOST_LENGTH)
}

/** "host[:port]" the browser used to reach the site. */
export function getRequestHost(event: H3Event): string {
  return resolveForwardedRequest(event).host ?? getRawRequestHost(event)
}

export function isHostAllowed(host: string): boolean {
  const network = getNetworkSettings()
  if (!host) return false
  return [network.frontendOrigins, listEndpointOrigins(network.apiEntries), listEndpointOrigins(network.cdnEntries)].some(origins => isHostInOrigins(host, origins))
}
