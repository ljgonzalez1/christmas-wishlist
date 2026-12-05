import type { QueryRunner } from '#server/core/database/connection'

/** Invitations (16.9.0): the admin's permission, the one e-mail the member sends with it, its acceptance. */
export interface InvitationRecord {
  id: string
  inviterId: string
  email: string | null
  sentAt: Date | null
  expiresAt: Date | null
  acceptedAt: Date | null
  acceptedUserId: string | null
  acceptedUsername: string | null
  revokedAt: Date | null
}

const COLUMNS = (runner: QueryRunner) => runner`
  invitation.id, invitation.inviter_id, invitation.email, invitation.sent_at, invitation.expires_at, invitation.accepted_at,
  invitation.accepted_user_id, joined.username AS accepted_username, invitation.revoked_at`

/** The member's latest invitation (the one that tells where they stand). */
export async function findLatestInvitation(runner: QueryRunner, inviterId: string): Promise<InvitationRecord | null> {
  const [row] = await runner<InvitationRecord[]>`
    SELECT ${COLUMNS(runner)} FROM account_invitations invitation LEFT JOIN users joined ON joined.id = invitation.accepted_user_id
     WHERE invitation.inviter_id = ${inviterId} ORDER BY invitation.granted_at DESC, invitation.id LIMIT 1`
  return row ?? null
}

/** The permission waiting to be used, locked until the transaction ends. */
export async function findOpenGrantForUpdate(runner: QueryRunner, inviterId: string): Promise<{ id: string } | null> {
  const [row] = await runner<{ id: string }[]>`
    SELECT id FROM account_invitations WHERE inviter_id = ${inviterId} AND sent_at IS NULL AND revoked_at IS NULL FOR UPDATE`
  return row ?? null
}

export async function insertGrant(runner: QueryRunner, id: string, inviterId: string, grantedBy: string): Promise<void> {
  await runner`INSERT INTO account_invitations (id, inviter_id, granted_by) VALUES (${id}, ${inviterId}, ${grantedBy})`
}

/** Ends the member's permission or their sent invitation that nobody used yet; how many ended. */
export async function revokeOpenInvitations(runner: QueryRunner, inviterId: string): Promise<number> {
  const rows = await runner`
    UPDATE account_invitations SET revoked_at = now()
     WHERE inviter_id = ${inviterId} AND revoked_at IS NULL AND accepted_at IS NULL RETURNING id`
  return rows.length
}

export async function markSent(runner: QueryRunner, id: string, email: string, tokenHash: string, days: number): Promise<void> {
  await runner`
    UPDATE account_invitations SET email = ${email}, token_hash = ${tokenHash}, sent_at = now(), expires_at = now() + make_interval(days => ${days})
     WHERE id = ${id}`
}

/** The e-mail could not leave: the permission is back as it was. */
export async function unmarkSent(runner: QueryRunner, id: string): Promise<void> {
  await runner`UPDATE account_invitations SET email = NULL, token_hash = NULL, sent_at = NULL, expires_at = NULL WHERE id = ${id} AND accepted_at IS NULL`
}

/** A sent invitation still valid (not used, not ended, not expired), with who sent it. */
export async function findUsableInvitation(runner: QueryRunner, filter: { tokenHash: string } | { id: string }): Promise<(InvitationRecord & { inviterName: string | null, inviterPublicId: string, inviterNickname: string | null }) | null> {
  const [row] = await runner<(InvitationRecord & { inviterName: string | null, inviterPublicId: string, inviterNickname: string | null })[]>`
    SELECT ${COLUMNS(runner)}, inviter.name AS inviter_name, inviter.nickname AS inviter_nickname, inviter.public_id AS inviter_public_id
      FROM account_invitations invitation LEFT JOIN users joined ON joined.id = invitation.accepted_user_id
      JOIN account_details inviter ON inviter.id = invitation.inviter_id AND inviter.status = 'active'
     WHERE ${'tokenHash' in filter ? runner`invitation.token_hash = ${filter.tokenHash}` : runner`invitation.id = ${filter.id}`}
       AND invitation.sent_at IS NOT NULL AND invitation.accepted_at IS NULL AND invitation.revoked_at IS NULL AND invitation.expires_at > now()`
  return row ?? null
}

/** Used once: only one account can take it. */
export async function markAccepted(runner: QueryRunner, id: string, userId: string): Promise<boolean> {
  const rows = await runner`
    UPDATE account_invitations SET accepted_user_id = ${userId}, accepted_at = now()
     WHERE id = ${id} AND accepted_at IS NULL AND revoked_at IS NULL AND expires_at > now() RETURNING id`
  return rows.length === 1
}
