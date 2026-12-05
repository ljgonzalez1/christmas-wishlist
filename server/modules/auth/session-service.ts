import { TUNING } from '#shared/config/tuning'
import type { H3Event } from 'h3'
import { getDatabase, type QueryRunner } from '#server/core/database/connection'
import { getClientIp, getUserAgent } from '#server/core/http/client-info'
import { signSessionToken } from '#server/core/security/session-token'
import type { Account } from '../accounts/account-types'
import { incrementTokenVersion } from '../accounts/credential-repository'
import { writeSessionCookie } from './session-cookies'
import { getSiteSettings } from '../settings/site-settings-service'
import type { AuthContext, ImpersonatorIdentity } from './auth-context'
import { computeRenewedExpiry, isRenewalDue } from './session-lifetime'
import { extendSession, insertSession, revokeAccountSessions } from './session-repository'

const IMPERSONATION_SECONDS = TUNING.serverModulesAuthSessionService.IMPERSONATION_SECONDS
const SHORT_SESSION_SECONDS = TUNING.serverModulesAuthSessionService.SHORT_SESSION_HOURS * 3600
const DAY_SECONDS = 86_400

export interface SessionOptions {
  /** "Keep me signed in" */
  remember: boolean
  /** The admin starting an impersonation */
  impersonatorId: string | null
  /** The admin's session length (1–60 days) */
  sessionDays: number
}

/** A session about to be opened. */
export interface SessionPlan {
  id: string
  remember: boolean
  impersonatorId: string | null
  expiresAt: Date
  /** null = browser-session cookie */
  cookieMaxAgeSeconds: number | null
}

function computeLifetimeSeconds(options: SessionOptions): number {
  if (options.impersonatorId) return IMPERSONATION_SECONDS
  const sessionSeconds = options.sessionDays * DAY_SECONDS
  return options.remember ? sessionSeconds : Math.min(SHORT_SESSION_SECONDS, sessionSeconds)
}

/**
 * Lifetime rules: "keep me signed in" lasts the admin's session days (3 by default, up to 60) with a persistent
 * cookie; otherwise at most 12 hours with a browser-session cookie; an impersonation lasts at most one hour and is
 * never remembered.
 */
export function planSession(options: SessionOptions): SessionPlan {
  const remember = options.remember && !options.impersonatorId
  const lifetimeSeconds = computeLifetimeSeconds({ ...options, remember })
  return {
    id: crypto.randomUUID(),
    remember,
    impersonatorId: options.impersonatorId,
    expiresAt: new Date(Date.now() + lifetimeSeconds * 1000),
    cookieMaxAgeSeconds: remember ? lifetimeSeconds : null,
  }
}

export async function signSession(account: Account, plan: SessionPlan): Promise<string> {
  return await signSessionToken({
    userId: account.id,
    sessionId: plan.id,
    tokenVersion: account.tokenVersion,
    impersonatorId: plan.impersonatorId,
    role: account.role,
    publicId: account.publicId,
    locale: account.locale,
    remember: plan.remember,
  }, plan.expiresAt)
}

/**
 * Records the session, hands its token to the browser in the session cookie and makes it the request's
 * authentication, so the rest of the request (and its response) already sees the new session.
 */
export async function startSession(event: H3Event, account: Account, plan: SessionPlan, impersonator: ImpersonatorIdentity | null = null): Promise<void> {
  await insertSession(getDatabase(), {
    id: plan.id,
    userId: account.id,
    impersonatorId: plan.impersonatorId,
    remember: plan.remember,
    expiresAt: plan.expiresAt,
    userAgent: getUserAgent(event),
    ip: getClientIp(event),
  })
  writeSessionCookie(event, await signSession(account, plan), plan.cookieMaxAgeSeconds)
  event.context.auth = { account, sessionId: plan.id, impersonator, transport: 'cookie', remember: plan.remember, expiresAt: plan.expiresAt }
}

/**
 * "Keep me signed in" lasts while it is used: once less than half of the period is left, the session and its cookie
 * are renewed for the full period (cookie requests only; bearer clients keep their token's expiry).
 */
export async function renewRememberedSession(event: H3Event, auth: AuthContext): Promise<void> {
  if (!auth.remember || auth.impersonator || auth.transport !== 'cookie') return
  const { sessionDays } = await getSiteSettings()
  if (!isRenewalDue(auth.expiresAt, sessionDays)) return
  const expiresAt = computeRenewedExpiry(sessionDays)
  await extendSession(getDatabase(), auth.sessionId, expiresAt)
  const plan: SessionPlan = { id: auth.sessionId, remember: true, impersonatorId: null, expiresAt, cookieMaxAgeSeconds: sessionDays * DAY_SECONDS }
  writeSessionCookie(event, await signSession(auth.account, plan), plan.cookieMaxAgeSeconds)
  auth.expiresAt = expiresAt
}

/**
 * Signs an account out everywhere: revokes its sessions and invalidates every token already issued (cookies,
 * bearer tokens of other devices). Applied after any e-mail or password change.
 */
export async function signOutEverywhere(runner: QueryRunner, accountId: string): Promise<void> {
  await revokeAccountSessions(runner, accountId)
  await incrementTokenVersion(runner, accountId)
}
