import { TUNING } from '#shared/config/tuning'
import { jwtVerify, SignJWT, type JWTPayload } from 'jose'
import { APP_VERSION } from '#shared/constants/app'
import type { UserRole } from '#shared/constants/statuses'
import { JWT_PATTERN, isUuid } from '#shared/text/identifiers'
import { getDeploymentId, isKnownDeployment } from '../deployment/deployment-identity'
import { getSigningKey, TOKEN_ALGORITHM, TOKEN_ISSUER } from './token-signing'

const SESSION_AUDIENCE = 'session'
const MAX_TOKEN_LENGTH = TUNING.serverCoreSecuritySessionToken.MAX_TOKEN_LENGTH

/** What a session token proves. Role and permissions are NOT trusted from it: they are re-read on every request. */
export interface SessionTokenClaims {
  userId: string
  sessionId: string
  tokenVersion: number
  impersonatorId: string | null
}

/** Everything needed to issue a session token (the informational claims describe the session to API clients). */
export interface SessionTokenSubject extends SessionTokenClaims {
  role: UserRole
  publicId: string
  locale: string | null
  remember: boolean
}

const ROLE_PERMISSIONS: Record<UserRole, readonly string[]> = {
  user: ['profile:own', 'list:read', 'list:write', 'gift:reserve', 'split:invite', 'finance:own', 'notifications:own'],
  admin: ['profile:own', 'admin:users', 'admin:impersonate', 'admin:settings', 'admin:mail', 'admin:audit', 'admin:password-policy', 'admin:logs'],
}

function buildInformationalClaims(subject: SessionTokenSubject, issuedAt: number): JWTPayload {
  return {
    role: subject.role,
    roles: [subject.role],
    perms: [...ROLE_PERMISSIONS[subject.role]],
    pid: subject.publicId,
    ...(subject.locale ? { lang: subject.locale } : {}),
    rem: subject.remember,
    amr: ['pwd'],
    auth_time: issuedAt,
    ver: APP_VERSION,
    ...(subject.impersonatorId ? { act: { sub: subject.impersonatorId, role: 'admin' } } : {}),
  }
}

export async function signSessionToken(subject: SessionTokenSubject, expiresAt: Date): Promise<string> {
  const issuedAt = Math.floor(Date.now() / 1000)
  const payload: JWTPayload = {
    sid: subject.sessionId,
    tv: subject.tokenVersion,
    dep: getDeploymentId(),
    ...(subject.impersonatorId ? { imp: subject.impersonatorId } : {}),
    ...buildInformationalClaims(subject, issuedAt),
  }
  return await new SignJWT(payload)
    .setProtectedHeader({ alg: TOKEN_ALGORITHM, typ: 'JWT' })
    .setSubject(subject.userId)
    .setJti(subject.sessionId)
    .setIssuer(TOKEN_ISSUER)
    .setAudience(SESSION_AUDIENCE)
    .setIssuedAt(issuedAt)
    .setNotBefore(issuedAt - 5)
    .setExpirationTime(Math.floor(expiresAt.getTime() / 1000))
    .sign(getSigningKey())
}

function readClaims(payload: JWTPayload): SessionTokenClaims | null {
  const { sub: userId, sid: sessionId, tv: tokenVersion, imp: impersonatorId, jti, dep } = payload
  if (!isUuid(userId) || !isUuid(sessionId) || typeof tokenVersion !== 'number') return null
  if (impersonatorId !== undefined && !isUuid(impersonatorId)) return null
  if (jti !== undefined && jti !== sessionId) return null
  // 16.11.1: issued by this deployment or an earlier one of this database (an upgrade keeps sessions); another
  // database's tokens are refused
  if (typeof dep !== 'string' || !isKnownDeployment(dep)) return null
  return { userId, sessionId, tokenVersion, impersonatorId: impersonatorId ?? null }
}

/** The claims of a valid session token, or null when it is malformed, expired, forged or from another database. */
export async function verifySessionToken(token: string): Promise<SessionTokenClaims | null> {
  if (token.length > MAX_TOKEN_LENGTH || !JWT_PATTERN.test(token)) return null
  try {
    const { payload } = await jwtVerify(token, getSigningKey(), {
      issuer: TOKEN_ISSUER, audience: SESSION_AUDIENCE, algorithms: [TOKEN_ALGORITHM], clockTolerance: 30,
    })
    return readClaims(payload)
  }
  catch {
    return null
  }
}
