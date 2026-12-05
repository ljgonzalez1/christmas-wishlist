import type { H3Event } from 'h3'
import { getDatabase } from '#server/core/database/connection'
import { getClientIp } from '#server/core/http/client-info'
import { verifySessionToken } from '#server/core/security/session-token'
import { recordAudit } from '../audit/audit-service'
import { buildAuditActor, type AuthContext } from './auth-context'
import { findAuthentication } from './authentication'
import { clearSessionCookies, readAdminSessionToken } from './session-cookies'
import { revokeAccountSessions, revokeOtherSessions, revokeOwnedSession, revokeSession } from './session-repository'

/** The admin's session kept aside during an impersonation is closed too. */
async function revokeAdminSessionAside(event: H3Event): Promise<void> {
  const adminToken = readAdminSessionToken(event)
  const claims = adminToken ? await verifySessionToken(adminToken) : null
  if (claims) await revokeSession(getDatabase(), claims.sessionId)
}

export async function signOut(event: H3Event): Promise<void> {
  const auth = await findAuthentication(event)
  if (auth) {
    await revokeSession(getDatabase(), auth.sessionId)
    await recordAudit(buildAuditActor(auth, getClientIp(event)), auth.impersonator ? 'impersonation_logout' : 'logout', { type: 'user', id: auth.account.id })
  }
  await revokeAdminSessionAside(event)
  clearSessionCookies(event)
  event.context.auth = null
}

/** Closes one of the person's sessions (signing out here when it is the current one). */
export async function revokeDeviceSession(event: H3Event, auth: AuthContext, sessionId: string): Promise<void> {
  await revokeOwnedSession(getDatabase(), auth.account.id, sessionId)
  await recordAudit(buildAuditActor(auth, getClientIp(event)), 'session_revoked', { type: 'session', id: sessionId })
  if (sessionId !== auth.sessionId) return
  clearSessionCookies(event)
  event.context.auth = null
}

/** 16.11.1: the profile's "sign out on every device": every session of the account, this one included. */
export async function revokeEveryDeviceSession(event: H3Event, auth: AuthContext): Promise<void> {
  await revokeAccountSessions(getDatabase(), auth.account.id)
  await recordAudit(buildAuditActor(auth, getClientIp(event)), 'sessions_revoked_all', { type: 'user', id: auth.account.id })
  clearSessionCookies(event)
  event.context.auth = null
}

export async function revokeOtherDeviceSessions(event: H3Event, auth: AuthContext): Promise<void> {
  await revokeOtherSessions(getDatabase(), auth.account.id, auth.sessionId)
  await recordAudit(buildAuditActor(auth, getClientIp(event)), 'sessions_revoked_others', { type: 'user', id: auth.account.id })
}
