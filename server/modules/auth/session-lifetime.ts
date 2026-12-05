import { TUNING } from '#shared/config/tuning'
import type { SessionRecord } from './session-repository'

/**
 * How long a session lasts once open. With "keep me signed in": a persistent cookie for the admin's session days,
 * renewed for the full period while it is used. Without it: the cookie dies with the browser, and the session also
 * ends on the server when its last open page closes (the page says so as it closes; a reload or another tab answers
 * within a grace period and keeps it) or when no page kept it alive for a while (a browser that was killed, a phone
 * that never said goodbye). An ended session's token is refused from then on.
 */
const TIMINGS = TUNING.serverModulesAuthSessionService
export const CLOSING_GRACE_SECONDS = TIMINGS.CLOSING_GRACE_SECONDS
export const IDLE_SECONDS = TIMINGS.SHORT_SESSION_IDLE_MINUTES * 60
const MS_PER_SECOND = 1000
const DAY_MS = 86_400_000

/** Whether a session without "keep me signed in" was left behind (its pages closed, or none kept it alive). */
export function isSessionAbandoned(session: Pick<SessionRecord, 'remember' | 'closingAt' | 'lastSeenAt'>, now = Date.now()): boolean {
  if (session.remember) return false
  if (session.closingAt && now - session.closingAt.getTime() > CLOSING_GRACE_SECONDS * MS_PER_SECOND) return true
  return now - session.lastSeenAt.getTime() > IDLE_SECONDS * MS_PER_SECOND
}

/** A remembered session is renewed for the full period once less than half of it is left. */
export function isRenewalDue(expiresAt: Date, sessionDays: number, now = Date.now()): boolean {
  return expiresAt.getTime() - now < sessionDays * DAY_MS * TIMINGS.REMEMBERED_RENEW_SHARE
}

export function computeRenewedExpiry(sessionDays: number, now = Date.now()): Date {
  return new Date(now + sessionDays * DAY_MS)
}
