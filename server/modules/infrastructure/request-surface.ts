import { timingSafeEqual } from 'node:crypto'
import type { H3Event } from 'h3'
import { classifyRequest, type SurfaceMatch } from '#shared/network/surfaces'
import { INTERNAL_CALL_HEADER } from '#shared/network/internal-paths'
import { findKey } from '#server/core/config/keys-store'
import { listActiveRoles } from '#server/modules/storage/file-store'
import { getStorageBuckets } from '#server/modules/storage/storage-config'
import { getNetworkSettings } from './network-settings-service'

/** Which surface a host + path is for, with the network and the buckets in force now. */
export function classifyServerRequest(host: string, path: string): SurfaceMatch {
  return classifyRequest(getNetworkSettings(), getStorageBuckets(), host, path, listActiveRoles())
}

/**
 * Whether a request carries the app's own internal key (server rendering and the watchdog, which reads it from the
 * keys volume). Compared in constant time; a missing key never matches.
 */
export function hasInternalCallKey(event: H3Event): boolean {
  const expected = findKey('INTERNAL_CALL_KEY')
  const given = getRequestHeader(event, INTERNAL_CALL_HEADER)
  if (!expected || !given || given.length !== expected.length) return false
  return timingSafeEqual(Buffer.from(given), Buffer.from(expected))
}

/** The key server rendering adds to its own calls (never sent to a browser: only the request context holds it). */
export function readInternalCallKey(): string | null {
  return findKey('INTERNAL_CALL_KEY')
}
