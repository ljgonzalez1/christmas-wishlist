import type { H3Event } from 'h3'
import { sanitizeText } from '#shared/text/sanitize-text'
import { getAppConfig } from '../config/app-config'
import { resolveForwardedRequest } from './forwarding'

/** The real client IP (through the trusted proxies of TRUSTED_PROXIES). */
export function getClientIp(event: H3Event): string {
  return resolveForwardedRequest(event).clientIp
}

/** Whether the browser reached the site over HTTPS (for Secure cookies). */
export function isHttpsRequest(event: H3Event): boolean {
  const config = getAppConfig()
  if (config.COOKIE_SECURE !== 'auto') return config.COOKIE_SECURE === 'true'
  const socket = event.node.req.socket as { encrypted?: boolean } | undefined
  if (socket?.encrypted) return true
  return resolveForwardedRequest(event).protocol === 'https'
}

export function getUserAgent(event: H3Event): string | null {
  const userAgent = getRequestHeader(event, 'user-agent')
  return userAgent ? sanitizeText(userAgent).slice(0, 300) : null
}
