import type { H3Event } from 'h3'
import { getDatabase } from '#server/core/database/connection'
import { verifySessionToken, type SessionTokenClaims } from '#server/core/security/session-token'
import { getDisplayName } from '../accounts/account-names'
import { findAccountById } from '../accounts/account-repository'
import type { Account } from '../accounts/account-types'
import type { AuthContext, ImpersonatorIdentity } from './auth-context'
import { readSessionCredential, type SessionCredential } from './session-cookies'
import { isSessionAbandoned } from './session-lifetime'
import { clearSessionClosing, findSession, revokeSession, type SessionRecord } from './session-repository'
import { findGateAdmin, isBackupGateActive, rememberAdminSession } from '../backups/backup-gate'

function isSessionUsable(session: SessionRecord | null, claims: SessionTokenClaims): session is SessionRecord {
  return session !== null
    && session.userId === claims.userId
    && session.revokedAt === null
    && session.expiresAt.getTime() > Date.now()
    && session.impersonatorId === claims.impersonatorId
}

function isAccountUsable(account: Account | null, claims: SessionTokenClaims): account is Account {
  return account !== null && account.status === 'active' && account.tokenVersion === claims.tokenVersion
}

/** Only an active admin impersonates, and only members. */
async function findImpersonator(impersonatorId: string, impersonated: Account): Promise<ImpersonatorIdentity | null> {
  const impersonator = await findAccountById(getDatabase(), impersonatorId)
  if (!impersonator || impersonator.role !== 'admin' || impersonator.status !== 'active' || impersonated.role !== 'user') return null
  return { id: impersonator.id, username: impersonator.username, name: getDisplayName(impersonator) }
}

export async function authenticateCredential(credential: SessionCredential): Promise<AuthContext | null> {
  const claims = await verifySessionToken(credential.token)
  if (!claims) return null
  const database = getDatabase()
  const session = await findSession(database, claims.sessionId)
  if (!isSessionUsable(session, claims)) return null
  if (isSessionAbandoned(session)) {
    await revokeSession(database, session.id)
    return null
  }
  const account = await findAccountById(database, claims.userId)
  if (!isAccountUsable(account, claims)) return null
  const impersonator = session.impersonatorId ? await findImpersonator(session.impersonatorId, account) : null
  if (session.impersonatorId && !impersonator) return null
  // Its last page had closed, but this request comes from a page still (or again) open: the session goes on
  if (session.closingAt) await clearSessionClosing(database, session.id)
  return { account, sessionId: session.id, impersonator, transport: credential.transport, remember: session.remember, expiresAt: session.expiresAt }
}

/**
 * The requester's session (token + session row + account state), resolved once per request. Role and status come
 * from the database, never from the token.
 */
export async function findAuthentication(event: H3Event): Promise<AuthContext | null> {
  if (event.context.auth !== undefined) return event.context.auth
  const credential = readSessionCredential(event)
  // While a backup or a restore holds the database (16.7.0) only the admin who started it is recognised, from memory
  if (isBackupGateActive()) event.context.auth = credential ? findGateAdmin(credential.token) : null
  else event.context.auth = credential ? await authenticateCredential(credential) : null
  if (credential && event.context.auth) rememberAdminSession(credential.token, event.context.auth)
  return event.context.auth
}

/** Whether the request carried a session cookie that no longer works (expired, revoked, other deployment…). */
export function hasRejectedSessionCookie(event: H3Event): boolean {
  // During a backup or a restore nobody else is recognised, but nobody's cookie is forgotten either (16.7.0)
  if (isBackupGateActive()) return false
  return event.context.auth === null && readSessionCredential(event)?.transport === 'cookie'
}

/**
 * A session found by its id alone (signed photo URLs carry it): still open, its account active. Weaker than a
 * token, so only used to read photos.
 */
export async function authenticateSessionId(sessionId: string): Promise<AuthContext | null> {
  if (isBackupGateActive()) return null
  const database = getDatabase()
  const session = await findSession(database, sessionId)
  if (!session || session.revokedAt !== null || session.expiresAt.getTime() <= Date.now() || isSessionAbandoned(session)) return null
  const account = await findAccountById(database, session.userId)
  if (account?.status !== 'active') return null
  const impersonator = session.impersonatorId ? await findImpersonator(session.impersonatorId, account) : null
  if (session.impersonatorId && !impersonator) return null
  return { account, sessionId: session.id, impersonator, transport: 'cookie', remember: session.remember, expiresAt: session.expiresAt }
}
