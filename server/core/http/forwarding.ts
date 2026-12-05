import { TUNING } from '#shared/config/tuning'
import type { H3Event } from 'h3'
import type { Surface } from '#shared/contracts/infrastructure'
import { getNetworkSettings } from '#server/modules/infrastructure/network-settings-service'
import { classifyServerRequest } from '#server/modules/infrastructure/request-surface'
import { readPeerAddress } from './front-proxy'
import { isAddressInRanges, normalizeAddress, parseAddress, parseAddressRanges, type AddressRange } from '#shared/network/address-ranges'

/**
 * What the browser really used, seen through any number of reverse proxies on any number of networks. Only the
 * proxies listed for the surface the request is for (frontend, API or photos; all of them when the surface is
 * unknown) are believed: X-Forwarded-For is walked from the right while each hop is a trusted proxy, so a client
 * can never forge its address, and X-Forwarded-Proto/-Host are read only from a trusted peer.
 */
export interface ForwardedRequest {
  clientIp: string
  isFromTrustedProxy: boolean
  protocol: string | null
  host: string | null
}

const MAX_HOPS = TUNING.serverCoreHttpForwarding.MAX_HOPS
const MAX_HOST_LENGTH = TUNING.serverCoreHttpForwarding.MAX_HOST_LENGTH
const UNKNOWN_ADDRESS = 'unknown'

declare module 'h3' {
  interface H3EventContext {
    /** Set by the path mapping, before any route runs */
    surface?: Surface | null
  }
}

function listTrustedEntries(event: H3Event): string[] {
  const proxies = getNetworkSettings().trustedProxies
  const surface = event.context.surface ?? classifyServerRequest(getRequestHeader(event, 'host') ?? '', event.path).surface
  const entries = surface ? proxies[surface] : [...proxies.frontend, ...proxies.api, ...proxies.cdn]
  // While developing the dev server itself is a proxy on this machine (see readSocketAddress)
  return import.meta.dev ? [...entries, 'loopback'] : entries
}

const parsedRanges = new Map<string, AddressRange[]>()

function readTrustedRanges(event: H3Event): AddressRange[] {
  const entries = listTrustedEntries(event)
  const cacheKey = entries.join(',')
  const cached = parsedRanges.get(cacheKey)
  if (cached) return cached
  const ranges = parseAddressRanges(entries).ranges
  parsedRanges.set(cacheKey, ranges)
  return ranges
}

function splitHeader(value: string | undefined): string[] {
  return (value ?? '').split(',').map(part => part.trim()).filter(Boolean)
}

/**
 * The peer's address. While developing, `nuxt dev` hands each request to the app through a local socket that has
 * no address: that peer is this machine (the dev server's own proxy), so the addresses it forwards are read.
 */
function readSocketAddress(event: H3Event): string {
  // 16.12.0: behind the container's own front proxy, the address that connected to it
  const address = readPeerAddress(event)
  if (!address && import.meta.dev) return '127.0.0.1'
  return normalizeAddress(address ?? UNKNOWN_ADDRESS)
}

function resolveClientThroughChain(peer: string, forwardedFor: string[], ranges: AddressRange[]): string {
  let current = peer
  const hops = forwardedFor.slice(-MAX_HOPS)
  while (hops.length && isAddressInRanges(current, ranges)) {
    const previous = normalizeAddress(hops.pop() ?? '')
    if (!parseAddress(previous)) break
    current = previous
  }
  return current
}

export function resolveForwardedRequest(event: H3Event): ForwardedRequest {
  const peer = readSocketAddress(event)
  const ranges = readTrustedRanges(event)
  const isFromTrustedProxy = ranges.length > 0 && isAddressInRanges(peer, ranges)
  if (!isFromTrustedProxy) return { clientIp: peer.slice(0, 64), isFromTrustedProxy, protocol: null, host: null }
  const forwardedHost = splitHeader(getRequestHeader(event, 'x-forwarded-host'))[0]
  return {
    clientIp: resolveClientThroughChain(peer, splitHeader(getRequestHeader(event, 'x-forwarded-for')), ranges).slice(0, 64),
    isFromTrustedProxy,
    // The edge proxy writes what the browser used; inner proxies may append their own value after it
    protocol: splitHeader(getRequestHeader(event, 'x-forwarded-proto'))[0]?.toLowerCase() ?? null,
    host: forwardedHost && forwardedHost.length <= MAX_HOST_LENGTH ? forwardedHost.toLowerCase() : null,
  }
}
