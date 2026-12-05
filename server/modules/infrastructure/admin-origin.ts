import type { H3Event } from 'h3'
import { isHostInOrigins, isPublicOrigin } from '#shared/network/origins'
import { getDatabase } from '#server/core/database/connection'
import { isHttpsRequest } from '#server/core/http/client-info'
import { getRequestHost } from '#server/core/http/hosts'
import { getNetworkSettings, rememberSeenPublicOrigin } from './network-settings-service'

/**
 * The public address the admin opens the site at, remembered for links and e-mails when the setup's frontend list
 * names no public address (see site-links). Only a page load counts (the API may live on another host), only a
 * public address the frontend accepts, and the session middleware calls this at most every few minutes.
 */
function isPageLoad(event: H3Event): boolean {
  if (event.method !== 'GET') return false
  const mode = getRequestHeader(event, 'sec-fetch-mode')
  if (mode) return mode === 'navigate' && getRequestHeader(event, 'sec-fetch-dest') === 'document'
  return (getRequestHeader(event, 'accept') ?? '').includes('text/html')
}

/**
 * Whether the browser itself used HTTPS: the request says so (TLS here or a trusted proxy), or the page it comes
 * from on this same host was https (a proxy that is not listed as trusted still leaves that in the Referer).
 */
function isSecureForBrowser(event: H3Event, host: string): boolean {
  if (isHttpsRequest(event)) return true
  try {
    const referer = new URL(getRequestHeader(event, 'referer') ?? '')
    return referer.protocol === 'https:' && referer.host === host
  }
  catch {
    return false
  }
}

export async function rememberAdminOrigin(event: H3Event): Promise<void> {
  if (!isPageLoad(event)) return
  const host = getRequestHost(event)
  const origin = `${isSecureForBrowser(event, host) ? 'https' : 'http'}://${host}`
  if (!host || !isPublicOrigin(origin) || !isHostInOrigins(host, getNetworkSettings().frontendOrigins)) return
  await rememberSeenPublicOrigin(getDatabase(), origin)
}
