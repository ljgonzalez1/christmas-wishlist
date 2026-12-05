import type { QueryRunner } from '#server/core/database/connection'

/** An e-mail change waiting for confirmation from both the new and the current address. */
export interface PendingEmailChange {
  id: string
  userId: string
  newEmail: string
  side: 'new' | 'old'
  newConfirmedAt: Date | null
  oldConfirmedAt: Date | null
  usedAt: Date | null
}

export async function invalidatePendingEmailChanges(runner: QueryRunner, userId: string): Promise<void> {
  await runner`UPDATE pending_email_changes SET used_at = now() WHERE user_id = ${userId} AND used_at IS NULL`
}

export async function insertPendingEmailChange(runner: QueryRunner, userId: string, newEmail: string, newTokenHash: string, oldTokenHash: string, lifetimeMinutes: number): Promise<void> {
  await runner`
    INSERT INTO pending_email_changes (id, user_id, new_email, new_token_hash, old_token_hash, expires_at)
    VALUES (${crypto.randomUUID()}, ${userId}, ${newEmail}, ${newTokenHash}, ${oldTokenHash}, now() + make_interval(mins => ${lifetimeMinutes}))`
}

/** The change one of its two links points at (used or not), locked until the transaction ends. */
export async function findEmailChangeByToken(runner: QueryRunner, tokenHash: string): Promise<PendingEmailChange | null> {
  const [row] = await runner<PendingEmailChange[]>`
    SELECT change.id, change.user_id, change.new_email,
           CASE WHEN change.new_token_hash = ${tokenHash} THEN 'new' ELSE 'old' END AS side,
           change.new_confirmed_at, change.old_confirmed_at, change.used_at
      FROM pending_email_changes change JOIN users account ON account.id = change.user_id
     WHERE (change.new_token_hash = ${tokenHash} OR change.old_token_hash = ${tokenHash}) AND change.expires_at > now()
       AND account.status = 'active' AND account.role = 'user'
     FOR UPDATE OF change`
  return row ?? null
}

export async function confirmEmailSide(runner: QueryRunner, changeId: string, side: 'new' | 'old'): Promise<void> {
  if (side === 'new') await runner`UPDATE pending_email_changes SET new_confirmed_at = COALESCE(new_confirmed_at, now()) WHERE id = ${changeId}`
  else await runner`UPDATE pending_email_changes SET old_confirmed_at = COALESCE(old_confirmed_at, now()) WHERE id = ${changeId}`
}
