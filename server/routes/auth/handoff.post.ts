import { getDatabase } from '#server/core/database/connection'
import { getRequestHost } from '#server/core/http/hosts'
import { verifyPurposeToken } from '#server/core/security/purpose-token'
import { findAccountById } from '#server/modules/accounts/account-repository'
import { writeSessionCookie } from '#server/modules/auth/session-cookies'
import { findSession } from '#server/modules/auth/session-repository'
import { signSession } from '#server/modules/auth/session-service'

/**
 * The session handed over to the page's own host. When the API answers on another host and its session cookie
 * does not reach this one (no session domain covering both), the page posts the one-minute token it received at
 * sign-in here, and gets the same session's cookie for this host: its server rendering then sees the member
 * (otherwise their own pages answer 401 and the server's HTML disagrees with the browser's). Same session, same
 * expiry; signing out anywhere ends it everywhere. Only the site's own pages may call it (Origin + marker header).
 */
const CSRF_HEADER_VALUE = 'lista-navidena'

function readHost(value: string | undefined): string | null {
  try {
    return value ? new URL(value).host.toLowerCase() : null
  }
  catch {
    return null
  }
}

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'cache-control', 'no-store')
  const host = getRequestHost(event).toLowerCase()
  const origin = getRequestHeader(event, 'origin')
  if (getRequestHeader(event, 'x-requested-with') !== CSRF_HEADER_VALUE || (origin && readHost(origin) !== host)) {
    throw createError({ statusCode: 403, statusMessage: 'Forbidden' })
  }
  const body = await readBody<{ token?: unknown }>(event).catch(() => null)
  const claims = typeof body?.token === 'string' ? await verifyPurposeToken(body.token, 'sessionHandoff') : null
  const session = claims ? await findSession(getDatabase(), claims.sessionId) : null
  const isAlive = !!session && session.userId === claims?.userId && !session.revokedAt && session.expiresAt.getTime() > Date.now()
  const account = isAlive ? await findAccountById(getDatabase(), session.userId) : null
  if (!session || !account) throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })
  const remainingSeconds = Math.max(1, Math.floor((session.expiresAt.getTime() - Date.now()) / 1000))
  const plan = { id: session.id, remember: session.remember, impersonatorId: session.impersonatorId, expiresAt: session.expiresAt, cookieMaxAgeSeconds: session.remember ? remainingSeconds : null }
  writeSessionCookie(event, await signSession(account, plan), plan.cookieMaxAgeSeconds)
  return { ok: true }
})
