import type { H3Event } from 'h3'
import { INTERNAL_CALL_HEADER } from '#shared/network/internal-paths'
import { HEALTH_PATH, isHealthPath, LIVENESS_PATH } from '#server/core/http/health-paths'
import { readPageOrigin } from '#server/core/http/page-origin'
import { resolveForwardedRequest } from '#server/core/http/forwarding'
import { readPeerAddress } from '#server/core/http/front-proxy'
import { isLoopbackAddress } from '#shared/network/address-ranges'
import { logger } from '#server/core/logging/logger'
import { classifyServerRequest, hasInternalCallKey, readInternalCallKey } from '#server/modules/infrastructure/request-surface'

/**
 * Public paths → the app's own routes. The API answers at each of its entries and each bucket at
 * <file entry>/<bucket>; such a request is renamed to the internal /_api/v1/… or /_cdn/<role>/… before any middleware
 * or route sees it, and its surface is remembered for the proxy rules. The Host header decides; when a proxy
 * rewrote it, the X-Forwarded-Host of a trusted proxy is used instead.
 *
 * The internal paths are not an address of the site: asked for directly they answer only to the app's own
 * processes (the internal key, or the health check from inside the container itself), and 404 to everybody else,
 * so the API and the files exist only where the admin put them.
 * h3 reads the path once per request when its handler starts, so the renaming wraps that handler.
 */
interface RenamableEvent {
  _path?: string
}

declare module 'h3' {
  interface H3EventContext {
    /** For server rendering's own calls to the internal API (see app/composables/api-client) */
    internalCallKey?: string | null
    /** The page's origin as the browser used it (see app/composables/asset-urls) */
    pageOrigin?: string
    /** 16.11.2: a call of the app to itself (server rendering, the watchdog), never counted against a person's limit */
    isInternalCall?: boolean
  }
}

const FORWARDING_HEADERS = ['x-forwarded-for', 'x-forwarded-host', 'forwarded', 'x-real-ip']

/** From inside the container itself: the loopback, with no proxy in between. */
function isFromThisContainer(event: H3Event): boolean {
  if (FORWARDING_HEADERS.some(name => getRequestHeader(event, name) !== undefined)) return false
  return isLoopbackAddress(readPeerAddress(event) ?? '')
}

/** The container's own health check: from the loopback, with no proxy in between, and only the health paths. */
function isLocalHealthCheck(event: H3Event, path: string): boolean {
  return isHealthPath(path) && isFromThisContainer(event)
}

/** Release 16's docker-compose.yml checks these from inside the containers: still answered there after an upgrade. */
const LEGACY_HEALTH_PATHS: Readonly<Record<string, string>> = { '/api/v1/health': HEALTH_PATH, '/api/v1/health/live': LIVENESS_PATH }

function splitUrl(url: string): { path: string, query: string } {
  const queryStart = url.indexOf('?')
  return queryStart === -1 ? { path: url, query: '' } : { path: url.slice(0, queryStart), query: url.slice(queryStart) }
}

function renameRequestPath(event: H3Event): void {
  const { path, query } = splitUrl(event.node.req.url ?? '/')
  const legacyHealthPath = LEGACY_HEALTH_PATHS[path]
  if (legacyHealthPath && isFromThisContainer(event)) {
    event.context.surface = 'api'
    event.node.req.url = `${legacyHealthPath}${query}`;
    (event as unknown as RenamableEvent)._path = event.node.req.url
    return
  }
  const directMatch = classifyServerRequest(getRequestHeader(event, 'host') ?? '', path)
  const isInternalCall = directMatch.isInternal && hasInternalCallKey(event)
  if (directMatch.isInternal && !isInternalCall && !isLocalHealthCheck(event, path)) {
    throw createError({ statusCode: 404, statusMessage: 'Not Found' })
  }
  event.context.isInternalCall = isInternalCall
  // A proxy that rewrote Host: the name it forwards counts if that proxy is trusted for any surface
  const forwardedHost = directMatch.surface ? null : resolveForwardedRequest(event).host
  const match = forwardedHost ? classifyServerRequest(forwardedHost, path) : directMatch
  event.context.surface = match.surface
  event.context.internalCallKey = readInternalCallKey()
  if (match.surface === 'frontend') event.context.pageOrigin = readPageOrigin(event)
  // The key never travels further than this process: routes and logs do not need it
  Reflect.deleteProperty(event.node.req.headers, INTERNAL_CALL_HEADER)
  if (match.internalPath === path) return
  const renamed = `${match.internalPath}${query}`
  event.node.req.url = renamed;
  (event as unknown as RenamableEvent)._path = renamed
}

export default defineNitroPlugin((nitroApp) => {
  const originalHandler = nitroApp.h3App.handler
  if (typeof originalHandler !== 'function') {
    logger.error('public paths: the HTTP handler cannot be wrapped; the API and the files cannot be reached')
    return
  }
  nitroApp.h3App.handler = defineEventHandler(async (event) => {
    renameRequestPath(event)
    return await originalHandler(event)
  })
})
