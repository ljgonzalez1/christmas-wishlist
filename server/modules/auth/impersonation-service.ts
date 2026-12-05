import type { H3Event } from 'h3'
import { getDatabase } from '#server/core/database/connection'
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '#server/core/errors/app-errors'
import { getClientIp } from '#server/core/http/client-info'
import { getDisplayName } from '../accounts/account-names'
import { findAccountById } from '../accounts/account-repository'
import type { Account } from '../accounts/account-types'
import { recordAudit } from '../audit/audit-service'
import { buildAuditActor, type AuthContext } from './auth-context'
import { authenticateCredential, findAuthentication } from './authentication'
import { ADMIN_COOKIE, clearSessionCookies, readAdminSessionToken, readSessionCredential, writeSessionCookie } from './session-cookies'
import { findSession, recordSessionActivity, revokeSession } from './session-repository'
import { verifySessionToken } from '#server/core/security/session-token'
import { planSession, startSession } from './session-service'

async function findImpersonationTarget(admin: AuthContext, memberId: string): Promise<Account> {
  if (memberId === admin.account.id) throw new BadRequestError('errors.impersonateSelf')
  const member = await findAccountById(getDatabase(), memberId)
  if (!member) throw new NotFoundError('errors.userNotFound')
  if (member.role === 'admin') throw new ForbiddenError('errors.impersonateAdmin')
  if (member.status !== 'active') throw new ConflictError('errors.impersonateActive')
  return member
}

/** The admin acts as a member for at most one hour; its own session is kept aside to come back to. */
export async function startImpersonation(event: H3Event, admin: AuthContext, memberId: string): Promise<void> {
  const member = await findImpersonationTarget(admin, memberId)
  const adminCredential = readSessionCredential(event)
  if (adminCredential?.transport === 'cookie') writeSessionCookie(event, adminCredential.token, null, ADMIN_COOKIE)
  const impersonator = { id: admin.account.id, username: admin.account.username, name: getDisplayName(admin.account) }
  await startSession(event, member, planSession({ remember: false, impersonatorId: admin.account.id, sessionDays: 1 }), impersonator)
  await recordAudit(buildAuditActor(admin, getClientIp(event)), 'impersonation_start', { type: 'user', id: member.id })
}

function computeRemainingSeconds(expiresAt: Date): number {
  return Math.floor((expiresAt.getTime() - Date.now()) / 1000)
}

/** Brings back the admin's own session when it is still valid; the request then continues as the admin. */
async function restoreAdminSession(event: H3Event, impersonatorId: string): Promise<void> {
  const adminToken = readAdminSessionToken(event)
  const adminAuth = adminToken ? await authenticateCredential({ token: adminToken, transport: 'cookie' }) : null
  if (!adminToken || !adminAuth || adminAuth.account.id !== impersonatorId) {
    clearSessionCookies(event)
    event.context.auth = null
    return
  }
  const session = await findSession(getDatabase(), adminAuth.sessionId)
  const remainingSeconds = session ? computeRemainingSeconds(session.expiresAt) : 0
  writeSessionCookie(event, adminToken, session?.remember ? remainingSeconds : null)
  event.context.auth = adminAuth
}

/** While the admin acts as a member, its own session kept aside counts as used too (it must not end idle meanwhile). */
export async function keepAsideAdminSessionAlive(event: H3Event): Promise<void> {
  const adminToken = readAdminSessionToken(event)
  const claims = adminToken ? await verifySessionToken(adminToken) : null
  if (claims) await recordSessionActivity(getDatabase(), claims.sessionId)
}

export async function stopImpersonation(event: H3Event): Promise<void> {
  const auth = await findAuthentication(event)
  if (!auth?.impersonator) throw new BadRequestError('errors.notImpersonating')
  await revokeSession(getDatabase(), auth.sessionId)
  await recordAudit(buildAuditActor(auth, getClientIp(event)), 'impersonation_stop', { type: 'user', id: auth.account.id })
  await restoreAdminSession(event, auth.impersonator.id)
  deleteCookie(event, ADMIN_COOKIE, { path: '/' })
}
