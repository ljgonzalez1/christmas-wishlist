import type { H3Event } from 'h3'
import { isHttpsRequest } from '#server/core/http/client-info'
import { ADMIN_COOKIE, SESSION_COOKIE } from '#server/core/http/cookie-names'
import { getRequestHost } from '#server/core/http/hosts'
import { getNetworkSettings } from '../infrastructure/network-settings-service'
import type { CredentialTransport } from './auth-context'

export { ADMIN_COOKIE, SESSION_COOKIE } from '#server/core/http/cookie-names'

export interface SessionCredential {
  token: string
  transport: CredentialTransport
}

const BEARER_PREFIX = 'Bearer '

/** The session token of the request: bearer header first (PWA/API clients), then the cookie. */
export function readSessionCredential(event: H3Event): SessionCredential | null {
  const authorization = getRequestHeader(event, 'authorization')
  if (authorization?.startsWith(BEARER_PREFIX)) return { token: authorization.slice(BEARER_PREFIX.length).trim(), transport: 'bearer' }
  const cookie = getCookie(event, SESSION_COOKIE)
  return cookie ? { token: cookie, transport: 'cookie' } : null
}

export function readAdminSessionToken(event: H3Event): string | null {
  return getCookie(event, ADMIN_COOKIE) ?? null
}

/**
 * The setup's cookie domain (".example.com") when this request's host is inside it, so app.example.com and
 * api.example.com share the session; otherwise the cookie stays on the host that set it.
 */
function readCookieDomain(event: H3Event): string | undefined {
  const domain = getNetworkSettings().cookieDomain
  if (!domain) return undefined
  const bare = domain.replace(/^\./, '')
  const hostname = getRequestHost(event).replace(/:\d+$/, '')
  return hostname === bare || hostname.endsWith(`.${bare}`) ? bare : undefined
}

/** maxAgeSeconds null = browser-session cookie (gone when the browser closes). */
export function writeSessionCookie(event: H3Event, token: string, maxAgeSeconds: number | null, cookieName = SESSION_COOKIE): void {
  setCookie(event, cookieName, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttpsRequest(event),
    path: '/',
    domain: readCookieDomain(event),
    ...(maxAgeSeconds ? { maxAge: maxAgeSeconds } : {}),
  })
}

export function clearAdminSessionCookie(event: H3Event): void {
  deleteCookie(event, ADMIN_COOKIE, { path: '/', domain: readCookieDomain(event) })
}

export function clearSessionCookies(event: H3Event): void {
  deleteCookie(event, SESSION_COOKIE, { path: '/', domain: readCookieDomain(event) })
  clearAdminSessionCookie(event)
}
