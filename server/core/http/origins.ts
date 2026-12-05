import type { H3Event } from 'h3'
import { ANY_ORIGIN, isHostInOrigins } from '#shared/network/origins'
import { matchCorsOrigin, resolveCorsOrigins } from '#shared/network/cors'
import { getNetworkSettings } from '#server/modules/infrastructure/network-settings-service'
import { getRequestHost } from './hosts'

/** "scheme://host[:port]" or null when invalid. */
export function normalizeOrigin(origin: string | undefined | null): string | null {
  if (!origin || origin === 'null' || origin.length > 300) return null
  try {
    const url = new URL(origin)
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.origin.toLowerCase() : null
  }
  catch {
    return null
  }
}

/** Value for Access-Control-Allow-Origin (null = not allowed; "*" = anyone, never with credentials). */
export function resolveCorsOrigin(origin: string | undefined | null): string | null {
  const normalized = normalizeOrigin(origin)
  const entries = resolveCorsOrigins(getNetworkSettings())
  if (entries.includes(ANY_ORIGIN)) return ANY_ORIGIN
  return normalized ? matchCorsOrigin(normalized, entries) : null
}

/** The Origin of a request carrying a cookie is this host or one of the site's own pages (anti-CSRF; "*" never counts). */
export function isSameSiteOrigin(event: H3Event, origin: string): boolean {
  const normalized = normalizeOrigin(origin)
  if (!normalized) return false
  const originHost = new URL(normalized).host
  const pageOrigins = getNetworkSettings().frontendOrigins.filter(entry => entry !== ANY_ORIGIN)
  return originHost === getRequestHost(event) || isHostInOrigins(originHost, pageOrigins)
}
