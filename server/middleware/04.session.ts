import { warnOnFailure } from '#server/core/logging/failure-notes'
import { HTTP } from '#shared/config/http'
import { TUNING } from '#shared/config/tuning'
import { getDatabase } from '#server/core/database/connection'
import { waitForStartup } from '#server/core/deployment/startup-state'
import { findAuthentication, hasRejectedSessionCookie } from '#server/modules/auth/authentication'
import { clearSessionCookies } from '#server/modules/auth/session-cookies'
import { recordSessionActivity } from '#server/modules/auth/session-repository'
import { renewRememberedSession } from '#server/modules/auth/session-service'
import { keepAsideAdminSessionAlive } from '#server/modules/auth/impersonation-service'
import { rememberAdminOrigin } from '#server/modules/infrastructure/admin-origin'
import { isBackupGateActive } from '#server/modules/backups/backup-gate'

/**
 * Resolves the session once per request (so the response language follows the account), forgets cookies that no
 * longer work (expired, revoked, another database, left behind) and records activity at most every few minutes
 * (renewing a "keep me signed in" session that is past half its period). 16.11.1: a page asked for while the server
 * is still starting waits for it (as the API does) and, if it is not ready in time, is answered without judging its
 * cookie — before, the cookie of a reload during a restart was taken for an ended session and deleted.
 */
const ACTIVITY_INTERVAL_MS = TUNING.serverMiddleware04Session.ACTIVITY_INTERVAL_MS
const MAX_TRACKED_SESSIONS = TUNING.serverMiddleware04Session.MAX_TRACKED_SESSIONS
const lastActivityBySession = new Map<string, number>()
const SKIPPED_PATH = /^\/(?:_nuxt\/|site\/|api\/v1\/health(?:\/live)?$|r\/)/

function isActivityDue(sessionId: string): boolean {
  return Date.now() - (lastActivityBySession.get(sessionId) ?? 0) > ACTIVITY_INTERVAL_MS
}

function rememberActivity(sessionId: string): void {
  if (lastActivityBySession.size >= MAX_TRACKED_SESSIONS) lastActivityBySession.clear()
  lastActivityBySession.set(sessionId, Date.now())
}

export default defineEventHandler(async (event) => {
  if (SKIPPED_PATH.test(event.path) || event.method === 'OPTIONS') return
  if (!(await waitForStartup(HTTP.startupWaitMs))) return
  const auth = await findAuthentication(event).catch(() => null)
  if (hasRejectedSessionCookie(event)) clearSessionCookies(event)
  if (!auth) return
  event.context.accountLocale = auth.account.locale
  // A backup or a restore holds the database (16.7.0): nothing is written until it ends
  if (isBackupGateActive()) return
  // The site's public address for links, from the admin's own page loads (written only when it changes)
  if (auth.account.role === 'admin' && !auth.impersonator) await rememberAdminOrigin(event).catch(warnOnFailure('session: the admin\'s site address was not remembered'))
  if (!isActivityDue(auth.sessionId)) return
  rememberActivity(auth.sessionId)
  // 16.13.1: none of these stops the request, but each failure stays in the log
  await recordSessionActivity(getDatabase(), auth.sessionId).catch(warnOnFailure('session: activity not recorded'))
  await renewRememberedSession(event, auth).catch(warnOnFailure('session: remembered session not renewed'))
  if (auth.impersonator) await keepAsideAdminSessionAlive(event).catch(warnOnFailure('session: the admin\'s own session was not kept alive'))
})
