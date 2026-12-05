import type { QueryRunner } from '#server/core/database/connection'

/** One-time links to choose a new password (reset) or to confirm a pending change. Only token hashes are stored. */
export interface PasswordResetRecord {
  id: string
  userId: string
}

export interface PendingPasswordChangeRecord {
  id: string
  userId: string
  newHash: string
}

export async function invalidateOpenResets(runner: QueryRunner, userId: string): Promise<void> {
  await runner`UPDATE password_reset_requests SET used_at = now() WHERE user_id = ${userId} AND used_at IS NULL`
}

export async function insertPasswordReset(runner: QueryRunner, userId: string, tokenHash: string, lifetimeMinutes: number): Promise<void> {
  await runner`
    INSERT INTO password_reset_requests (id, user_id, token_hash, expires_at)
    VALUES (${crypto.randomUUID()}, ${userId}, ${tokenHash}, now() + make_interval(mins => ${lifetimeMinutes}))`
}

/** A usable reset link of an active member, locked until the transaction ends. */
export async function findUsableReset(runner: QueryRunner, tokenHash: string): Promise<PasswordResetRecord | null> {
  const [row] = await runner<PasswordResetRecord[]>`
    SELECT reset.id, reset.user_id FROM password_reset_requests reset JOIN users account ON account.id = reset.user_id
     WHERE reset.token_hash = ${tokenHash} AND reset.used_at IS NULL AND reset.expires_at > now()
       AND account.status = 'active' AND account.role = 'user'
     FOR UPDATE OF reset`
  return row ?? null
}

export async function markResetUsed(runner: QueryRunner, resetId: string): Promise<void> {
  await runner`UPDATE password_reset_requests SET used_at = now() WHERE id = ${resetId}`
}

export async function invalidatePendingChanges(runner: QueryRunner, userId: string): Promise<void> {
  await runner`UPDATE pending_password_changes SET used_at = now() WHERE user_id = ${userId} AND used_at IS NULL`
}

export async function insertPendingChange(runner: QueryRunner, userId: string, newHash: string, tokenHash: string, lifetimeMinutes: number): Promise<void> {
  await runner`
    INSERT INTO pending_password_changes (id, user_id, new_hash, token_hash, expires_at)
    VALUES (${crypto.randomUUID()}, ${userId}, ${newHash}, ${tokenHash}, now() + make_interval(mins => ${lifetimeMinutes}))`
}

export async function findUsablePendingChange(runner: QueryRunner, tokenHash: string): Promise<PendingPasswordChangeRecord | null> {
  const [row] = await runner<PendingPasswordChangeRecord[]>`
    SELECT pending.id, pending.user_id, pending.new_hash FROM pending_password_changes pending JOIN users account ON account.id = pending.user_id
     WHERE pending.token_hash = ${tokenHash} AND pending.used_at IS NULL AND pending.expires_at > now()
       AND account.status = 'active' AND account.role = 'user'
     FOR UPDATE OF pending`
  return row ?? null
}

export async function markPendingChangeUsed(runner: QueryRunner, changeId: string): Promise<void> {
  await runner`UPDATE pending_password_changes SET used_at = now() WHERE id = ${changeId}`
}
