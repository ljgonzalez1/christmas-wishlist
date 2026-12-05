import { signPurposeToken } from '#server/core/security/purpose-token'
import { TUNING } from '#shared/config/tuning'
import type { H3Event } from 'h3'
import type { ActiveSession, BearerToken, SessionInfo, SignInResult } from '#shared/contracts/account'
import { getDatabase } from '#server/core/database/connection'
import { NotFoundError } from '#server/core/errors/app-errors'
import { sanitizeText } from '#shared/text/sanitize-text'
import { mapToOwnAccount } from '../accounts/account-mapper'
import { buildViewer, type AuthContext } from './auth-context'
import { createGateMaintenanceError, isBackupGateActive } from '../backups/backup-gate'
import { findAuthentication, hasRejectedSessionCookie } from './authentication'
import { readSessionCredential } from './session-cookies'
import { findSession, listActiveSessions, type SessionRecord } from './session-repository'
import { signSession } from './session-service'

const USER_AGENT_MAX_LENGTH = TUNING.serverModulesAuthSessionQueries.USER_AGENT_MAX_LENGTH

/**
 * The current session (or an empty one). Server-side rendering uses it to render without flicker. 16.11.1: while a
 * backup or a restore holds the database, a session that cannot be checked is answered "maintenance", never "none"
 * (the page keeps it; only the admin who started the job is recognised meanwhile).
 */
export async function getSessionInfo(event: H3Event): Promise<SessionInfo> {
  const auth = await findAuthentication(event)
  if (!auth && isBackupGateActive() && readSessionCredential(event)) throw createGateMaintenanceError()
  // Without a session: whether this browser's session cookie is one that ended (the page then offers signing in again)
  if (!auth) return { user: null, impersonator: null, remember: false, ended: hasRejectedSessionCookie(event) }
  return { user: mapToOwnAccount(auth.account, buildViewer(auth)), impersonator: auth.impersonator, remember: auth.remember }
}

/** A token for API clients that cannot keep cookies (same session, same expiry). */
export async function createBearerToken(auth: AuthContext): Promise<BearerToken> {
  const session = await findSession(getDatabase(), auth.sessionId)
  if (!session) throw new NotFoundError()
  const plan = { id: session.id, remember: session.remember, impersonatorId: session.impersonatorId, expiresAt: session.expiresAt, cookieMaxAgeSeconds: null }
  return { token: await signSession(auth.account, plan), expiresAt: session.expiresAt.toISOString() }
}

export function buildSignInResult(auth: AuthContext, bearer: BearerToken | null, isFirstSignIn = false, handoff: string | null = null): SignInResult {
  return { user: mapToOwnAccount(auth.account, buildViewer(auth)), mustChangePassword: auth.account.mustChangePassword, isFirstSignIn, bearer, remember: auth.remember, handoff }
}

const HANDOFF_LIFETIME_SECONDS = 60

/** The token the page posts to its own host (/auth/handoff) when the session cookie was set on the API's host. */
export async function createSessionHandoff(auth: AuthContext): Promise<string | null> {
  if (auth.transport !== 'cookie' || auth.impersonator) return null
  return await signPurposeToken('sessionHandoff', { sessionId: auth.sessionId, userId: auth.account.id }, HANDOFF_LIFETIME_SECONDS)
}

/** API clients ask for a bearer token with this header. */
export function wantsBearerToken(event: H3Event): boolean {
  return getRequestHeader(event, 'x-token-mode') === 'bearer'
}

function mapToActiveSession(session: SessionRecord, currentSessionId: string): ActiveSession {
  return {
    id: session.id,
    current: session.id === currentSessionId,
    createdAt: session.createdAt.toISOString(),
    lastSeenAt: session.lastSeenAt.toISOString(),
    expiresAt: session.expiresAt.toISOString(),
    userAgent: sanitizeText(session.userAgent ?? '').slice(0, USER_AGENT_MAX_LENGTH) || null,
    ip: sanitizeText(session.ip ?? '') || null,
    impersonation: session.impersonatorId !== null,
  }
}

export async function listDeviceSessions(auth: AuthContext): Promise<ActiveSession[]> {
  const sessions = await listActiveSessions(getDatabase(), auth.account.id)
  return sessions.map(session => mapToActiveSession(session, auth.sessionId))
}
