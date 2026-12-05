import type { QueryRunner } from '#server/core/database/connection'

export interface SessionRecord {
  id: string
  userId: string
  impersonatorId: string | null
  remember: boolean
  createdAt: Date
  lastSeenAt: Date
  /** The last open page closed (a session without "keep me signed in" ends a moment later unless a page answers) */
  closingAt: Date | null
  expiresAt: Date
  revokedAt: Date | null
  userAgent: string | null
  ip: string | null
}

export type NewSession = Pick<SessionRecord, 'id' | 'userId' | 'impersonatorId' | 'remember' | 'expiresAt' | 'userAgent' | 'ip'>

export async function insertSession(runner: QueryRunner, session: NewSession): Promise<void> {
  await runner`
    INSERT INTO sessions (id, user_id, impersonator_id, remember, expires_at, user_agent, ip)
    VALUES (${session.id}, ${session.userId}, ${session.impersonatorId}, ${session.remember}, ${session.expiresAt},
            ${session.userAgent}, ${session.ip})`
}

export async function findSession(runner: QueryRunner, sessionId: string): Promise<SessionRecord | null> {
  const [row] = await runner<SessionRecord[]>`SELECT * FROM sessions WHERE id = ${sessionId}`
  return row ?? null
}

export async function listActiveSessions(runner: QueryRunner, userId: string): Promise<SessionRecord[]> {
  return await runner<SessionRecord[]>`
    SELECT * FROM sessions WHERE user_id = ${userId} AND revoked_at IS NULL AND expires_at > now() AND impersonator_id IS NULL
    ORDER BY last_seen_at DESC`
}

export async function recordSessionActivity(runner: QueryRunner, sessionId: string): Promise<void> {
  await runner`UPDATE sessions SET last_seen_at = now() WHERE id = ${sessionId}`
}

/** Only sessions without "keep me signed in" end when their last page closes. */
export async function markSessionClosing(runner: QueryRunner, sessionId: string): Promise<void> {
  await runner`UPDATE sessions SET closing_at = now() WHERE id = ${sessionId} AND remember = false AND revoked_at IS NULL`
}

/** A page answered (a reload, another tab): the session goes on. */
export async function clearSessionClosing(runner: QueryRunner, sessionId: string): Promise<void> {
  await runner`UPDATE sessions SET closing_at = NULL, last_seen_at = now() WHERE id = ${sessionId}`
}

/** The session stays open longer ("keep me signed in" while it is used). */
export async function extendSession(runner: QueryRunner, sessionId: string, expiresAt: Date): Promise<void> {
  await runner`UPDATE sessions SET expires_at = ${expiresAt} WHERE id = ${sessionId} AND revoked_at IS NULL`
}

/** Sessions without "keep me signed in" whose last page closed, or that no page kept alive: revoked. */
export async function revokeAbandonedSessions(runner: QueryRunner, graceSeconds: number, idleSeconds: number): Promise<number> {
  const rows = await runner`
    UPDATE sessions SET revoked_at = now()
    WHERE revoked_at IS NULL AND remember = false
      AND (closing_at < now() - make_interval(secs => ${graceSeconds}) OR last_seen_at < now() - make_interval(secs => ${idleSeconds}))
    RETURNING id`
  return rows.count
}

export async function revokeSession(runner: QueryRunner, sessionId: string): Promise<void> {
  await runner`UPDATE sessions SET revoked_at = now() WHERE id = ${sessionId} AND revoked_at IS NULL`
}

export async function revokeOwnedSession(runner: QueryRunner, userId: string, sessionId: string): Promise<void> {
  await runner`UPDATE sessions SET revoked_at = now() WHERE id = ${sessionId} AND user_id = ${userId} AND revoked_at IS NULL`
}

export async function revokeOtherSessions(runner: QueryRunner, userId: string, keptSessionId: string): Promise<void> {
  await runner`UPDATE sessions SET revoked_at = now() WHERE user_id = ${userId} AND id <> ${keptSessionId} AND revoked_at IS NULL`
}

/** Every session of the account, including the impersonations it started. */
export async function revokeAccountSessions(runner: QueryRunner, userId: string): Promise<void> {
  await runner`UPDATE sessions SET revoked_at = now() WHERE (user_id = ${userId} OR impersonator_id = ${userId}) AND revoked_at IS NULL`
}

/** Every open session of the site (the signing key changed: no token is valid any more). */
export async function revokeEverySession(runner: QueryRunner): Promise<void> {
  await runner`UPDATE sessions SET revoked_at = now() WHERE revoked_at IS NULL`
}
