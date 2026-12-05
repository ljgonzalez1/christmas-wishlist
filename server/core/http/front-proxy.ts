import type { H3Event } from 'h3'
import type { StorageConnection } from '#shared/contracts/infrastructure'
import { isLoopbackAddress, normalizeAddress, parseAddress } from '#shared/network/address-ranges'
import { getAppConfig } from '#server/core/config/app-config'

/**
 * 16.12.0: inside the app's container a small nginx (docker/app/nginx.conf, started by docker/app/front-proxy.sh)
 * answers port 3000: the files of the public buckets go straight from the storage to the browser, and every other
 * request reaches the app unchanged, on 127.0.0.1 only. The proxy writes who connected to it in X-Ln-Peer: the app
 * reads that as the peer (so trusted proxies, client addresses and the container's own health checks work exactly as
 * before), but only from the loopback and only while the container says the proxy is there (bare-metal installs,
 * development and the sentinel never are). Without the proxy (it failed its check, or FRONT_PROXY=off) the app
 * answers port 3000 itself, as until 16.11.2.
 */
export const PEER_HEADER = 'x-ln-peer'
/** The proxy asks the app to send a download itself (its own copy from the storage failed) */
export const HANDOFF_HEADER = 'x-ln-handoff'
/** Where a download is handed to the proxy (docker/app/nginx.conf: internal only, never reachable from outside) */
export const STORAGE_HANDOFF_PREFIX = '/_ln_internal/s3'

export function isFrontProxyActive(): boolean {
  return getAppConfig().LISTA_FRONT_PROXY === 'nginx'
}

/** The address that connected: the socket's, or behind the front proxy the one it reports. */
export function readPeerAddress(event: H3Event): string | undefined {
  const socketAddress = event.node.req.socket?.remoteAddress
  if (!socketAddress || !isFrontProxyActive() || !isLoopbackAddress(socketAddress)) return socketAddress
  const reported = getRequestHeader(event, PEER_HEADER)?.trim() ?? ''
  return reported && parseAddress(normalizeAddress(reported)) ? reported : socketAddress
}

/**
 * The storage the front proxy reaches (the bundled Garage, path-style: "http://storage:3900"): only then are its
 * public buckets served straight and backups handed to the proxy.
 */
export function isFrontProxyStorage(connection: StorageConnection): boolean {
  const storageHost = getAppConfig().LISTA_FRONT_PROXY_STORAGE
  if (!isFrontProxyActive() || !storageHost || connection.driver !== 's3' || !connection.forcePathStyle) return false
  try {
    return new URL(connection.endpoint).host === storageHost
  }
  catch {
    return false
  }
}
