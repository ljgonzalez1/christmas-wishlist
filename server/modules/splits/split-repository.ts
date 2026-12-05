import type { SplitStatus } from '#shared/constants/statuses'
import type { QueryRunner } from '#server/core/database/connection'

/** How an invitee reaches an invitation: the e-mailed link, or the app (an invitation linked to their account). */
export type InvitationLocator = { tokenHash: string } | { invitationId: string, userId: string }

export interface InvitationRecord {
  id: string
  giftId: string
  status: SplitStatus
  expiresAt: Date
  suggestedBasisPoints: number | null
  shareBasisPoints: number | null
  message: string | null
  giftName: string
  giftPrice: number
  ownerPublicId: string
  ownerName: string | null
  ownerNickname: string | null
  inviterId: string
  inviterPublicId: string
  inviterName: string | null
  inviterNickname: string | null
  inviteeUserId: string | null
  inviteeEmail: string | null
  inviteeName: string | null
}

export interface AcceptedShare {
  publicId: string | null
  accountName: string | null
  nickname: string | null
  inviteeName: string | null
  inviteeEmail: string | null
  shareBasisPoints: number
}

export interface NewInvitation {
  id: string
  giftId: string
  inviterId: string
  inviteeUserId: string | null
  inviteeEmail: string | null
  inviteeName: string | null
  inviteeLocale: string
  suggestedBasisPoints: number | null
  message: string | null
  tokenHash: string
  expiresAt: Date
}

function matchLocator(runner: QueryRunner, locator: InvitationLocator) {
  return 'tokenHash' in locator
    ? runner`share.token_hash = ${locator.tokenHash}`
    : runner`share.id = ${locator.invitationId} AND share.invitee_user_id = ${locator.userId}`
}

export async function findInvitation(runner: QueryRunner, locator: InvitationLocator): Promise<InvitationRecord | null> {
  const [row] = await runner<InvitationRecord[]>`
    SELECT share.id, share.gift_id, share.status, share.expires_at, share.suggested_bp AS suggested_basis_points,
           share.share_bp AS share_basis_points, share.message, COALESCE(gift.name, '') AS gift_name,
           COALESCE(CASE WHEN gift.kind IN ('giftcard', 'money') THEN part.amount ELSE gift.price * COALESCE(part.quantity, 1) END, 0) AS gift_price,
           owner.public_id AS owner_public_id, owner.name AS owner_name, owner.nickname AS owner_nickname,
           share.inviter_id, inviter.public_id AS inviter_public_id, inviter.name AS inviter_name, inviter.nickname AS inviter_nickname,
           share.invitee_user_id, share.invitee_email, share.invitee_name
      FROM split_invitations share
      JOIN gifts gift ON gift.id = share.gift_id
      JOIN account_details owner ON owner.id = gift.owner_id
      JOIN account_details inviter ON inviter.id = share.inviter_id
      LEFT JOIN gift_reservations part ON part.gift_id = share.gift_id AND part.reserver_id = share.inviter_id
     WHERE ${matchLocator(runner, locator)}`
  return row ?? null
}

/** The shares of one split: the inviter's part of the gift (other givers of the same gift have splits of their own). */
function matchSplitOf(runner: QueryRunner, invitationId: string) {
  return runner`share.inviter_id = (SELECT own.inviter_id FROM split_invitations own WHERE own.id = ${invitationId})`
}

export async function listAcceptedShares(runner: QueryRunner, giftId: string, exceptInvitationId: string): Promise<AcceptedShare[]> {
  return await runner<AcceptedShare[]>`
    SELECT invitee.public_id, invitee.name AS account_name, invitee.nickname, share.invitee_name, share.invitee_email,
           share.share_bp AS share_basis_points
      FROM split_invitations share LEFT JOIN account_details invitee ON invitee.id = share.invitee_user_id
     WHERE share.gift_id = ${giftId} AND share.status = 'accepted' AND share.id <> ${exceptInvitationId} AND ${matchSplitOf(runner, exceptInvitationId)}
     ORDER BY share.responded_at`
}

export async function sumAcceptedShares(runner: QueryRunner, giftId: string, exceptInvitationId: string): Promise<number> {
  const [row] = await runner<{ total: number }[]>`
    SELECT COALESCE(SUM(share.share_bp), 0)::int AS total FROM split_invitations share
     WHERE share.gift_id = ${giftId} AND share.status = 'accepted' AND share.id <> ${exceptInvitationId} AND ${matchSplitOf(runner, exceptInvitationId)}`
  return row?.total ?? 0
}

/** Pending, not expired, and the inviter still holds the reservation and is active. */
export async function isInvitationAnswerable(runner: QueryRunner, invitationId: string): Promise<boolean> {
  const [row] = await runner<{ answerable: boolean }[]>`
    SELECT EXISTS (
      SELECT 1 FROM split_invitations share
        JOIN gift_reservations reservation ON reservation.gift_id = share.gift_id AND reservation.reserver_id = share.inviter_id
        JOIN users inviter ON inviter.id = share.inviter_id AND inviter.status = 'active'
        JOIN gifts gift ON gift.id = share.gift_id AND gift.withdrawn_at IS NULL
       WHERE share.id = ${invitationId} AND share.status = 'pending' AND share.expires_at > now()
    ) AS answerable`
  return row?.answerable ?? false
}

export async function recordAnswer(runner: QueryRunner, invitationId: string, status: 'accepted' | 'rejected', shareBasisPoints: number | null): Promise<void> {
  await runner`UPDATE split_invitations SET status = ${status}, share_bp = ${shareBasisPoints}, responded_at = now() WHERE id = ${invitationId}`
}

/** Links a member account with the invited e-mail (unless that member already takes part in this gift). */
export async function linkInviteeAccount(runner: QueryRunner, invitationId: string): Promise<void> {
  await runner`
    UPDATE split_invitations share SET invitee_user_id = member.id
      FROM account_details member
     WHERE share.id = ${invitationId} AND share.invitee_user_id IS NULL AND lower(member.email) = share.invitee_email
       AND member.status = 'active' AND member.role = 'user'
       AND NOT EXISTS (SELECT 1 FROM split_invitations other WHERE other.gift_id = share.gift_id AND other.inviter_id = share.inviter_id
                       AND other.invitee_user_id = member.id
                       AND other.status IN ('pending', 'accepted', 'suspended') AND other.id <> share.id)`
}

export async function countOpenInvitations(runner: QueryRunner, giftId: string, inviterId: string): Promise<number> {
  const [row] = await runner<{ total: number }[]>`
    SELECT count(*)::int AS total FROM split_invitations
     WHERE gift_id = ${giftId} AND inviter_id = ${inviterId} AND status IN ('pending', 'accepted', 'suspended')`
  return row?.total ?? 0
}

export async function insertInvitation(runner: QueryRunner, invitation: NewInvitation): Promise<void> {
  await runner`
    INSERT INTO split_invitations (id, gift_id, inviter_id, invitee_user_id, invitee_email, invitee_name, invitee_locale,
                                   suggested_bp, message, token_hash, expires_at)
    VALUES (${invitation.id}, ${invitation.giftId}, ${invitation.inviterId}, ${invitation.inviteeUserId}, ${invitation.inviteeEmail},
            ${invitation.inviteeName}, ${invitation.inviteeLocale}, ${invitation.suggestedBasisPoints}, ${invitation.message},
            ${invitation.tokenHash}, ${invitation.expiresAt})`
}

/** An open invitation of the gift that the person may cancel (as reserver) or leave (as invitee). */
export async function isInvitationCancellableBy(runner: QueryRunner, giftId: string, invitationId: string, userId: string): Promise<boolean> {
  const [row] = await runner<{ found: boolean }[]>`
    SELECT EXISTS (
      SELECT 1 FROM split_invitations share
        JOIN gift_reservations reservation ON reservation.gift_id = share.gift_id AND reservation.reserver_id = share.inviter_id
       WHERE share.id = ${invitationId} AND share.gift_id = ${giftId} AND share.status IN ('pending', 'accepted')
         AND (reservation.reserver_id = ${userId} OR share.invitee_user_id = ${userId})
    ) AS found`
  return row?.found ?? false
}

export async function cancelInvitation(runner: QueryRunner, invitationId: string): Promise<void> {
  await runner`UPDATE split_invitations SET status = 'cancelled', cancel_reason = 'cancelled', responded_at = now() WHERE id = ${invitationId}`
}

export async function findAcceptedParticipationId(runner: QueryRunner, giftId: string, userId: string): Promise<string | null> {
  const [row] = await runner<{ id: string }[]>`
    SELECT id FROM split_invitations WHERE gift_id = ${giftId} AND invitee_user_id = ${userId} AND status = 'accepted'`
  return row?.id ?? null
}

export async function updateShare(runner: QueryRunner, invitationId: string, shareBasisPoints: number): Promise<void> {
  await runner`UPDATE split_invitations SET share_bp = ${shareBasisPoints} WHERE id = ${invitationId}`
}

export async function updateParticipantReveal(runner: QueryRunner, giftId: string, userId: string, isRevealed: boolean): Promise<void> {
  await runner`
    UPDATE split_invitations SET reveal_to_owner = ${isRevealed}, reveal_confirmed_at = ${isRevealed ? new Date() : null}
     WHERE gift_id = ${giftId} AND invitee_user_id = ${userId} AND status = 'accepted'`
}

export async function listPendingInvitationIds(runner: QueryRunner, userId: string): Promise<string[]> {
  const rows = await runner<{ id: string }[]>`
    SELECT share.id FROM split_invitations share
      JOIN gift_reservations reservation ON reservation.gift_id = share.gift_id AND reservation.reserver_id = share.inviter_id
     WHERE share.invitee_user_id = ${userId} AND share.status = 'pending' AND share.expires_at > now()
     ORDER BY share.created_at DESC LIMIT 50`
  return rows.map(row => row.id)
}
