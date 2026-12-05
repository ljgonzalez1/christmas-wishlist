import type { SplitStatus } from '#shared/constants/statuses'
import type { QueryRunner } from '#server/core/database/connection'

/** A participant of a split as stored (with the linked account's names when there is one). */
export interface ParticipantRecord {
  id: string
  giftId: string
  inviteeUserId: string | null
  inviteeEmail: string | null
  inviteeName: string | null
  inviteePublicId: string | null
  inviteeAccountName: string | null
  inviteeNickname: string | null
  inviteeAvatarImageId: string | null
  shareBasisPoints: number | null
  suggestedBasisPoints: number | null
  status: SplitStatus
  expiresAt: Date
  revealToOwner: boolean
  /** Only the person who reserved sees participants' e-mails */
  viewerIsReserver: boolean
}

/** Whoever gives a gift (reserver and accepted participants), as its owner may learn when they chose to reveal. */
export interface GiverRecord {
  giftId: string
  publicId: string
  name: string | null
  nickname: string | null
  revealed: boolean
}

/** Open participations the viewer may see: all of their own split; the accepted ones of the split they share; their own. */
export async function listVisibleParticipants(runner: QueryRunner, giftIds: string[], viewerId: string): Promise<ParticipantRecord[]> {
  if (giftIds.length === 0) return []
  return await runner<ParticipantRecord[]>`
    SELECT share.id, share.gift_id, share.invitee_user_id, share.invitee_email, share.invitee_name,
           invitee.public_id AS invitee_public_id, invitee.name AS invitee_account_name, invitee.nickname AS invitee_nickname,
           invitee.avatar_image_id AS invitee_avatar_image_id,
           share.share_bp AS share_basis_points, share.suggested_bp AS suggested_basis_points, share.status, share.expires_at,
           share.reveal_to_owner, (reservation.reserver_id = ${viewerId}) AS viewer_is_reserver
      FROM split_invitations share
      JOIN gift_reservations reservation ON reservation.gift_id = share.gift_id AND reservation.reserver_id = share.inviter_id
      LEFT JOIN account_details invitee ON invitee.id = share.invitee_user_id
     WHERE share.gift_id = ANY(${giftIds}::uuid[]) AND share.status IN ('pending', 'accepted', 'suspended')
       AND (reservation.reserver_id = ${viewerId} OR share.invitee_user_id = ${viewerId}
            OR (share.status = 'accepted' AND EXISTS (
              SELECT 1 FROM split_invitations mine WHERE mine.gift_id = share.gift_id AND mine.inviter_id = share.inviter_id
                 AND mine.invitee_user_id = ${viewerId} AND mine.status = 'accepted')))
     ORDER BY share.created_at`
}

export async function listGivers(runner: QueryRunner, giftIds: string[]): Promise<GiverRecord[]> {
  if (giftIds.length === 0) return []
  return await runner<GiverRecord[]>`
    SELECT reservation.gift_id, giver.public_id, giver.name, giver.nickname, reservation.reveal_giver AS revealed
      FROM gift_reservations reservation JOIN account_details giver ON giver.id = reservation.reserver_id
     WHERE reservation.gift_id = ANY(${giftIds}::uuid[])
    UNION ALL
    SELECT share.gift_id, giver.public_id, giver.name, giver.nickname, share.reveal_to_owner AS revealed
      FROM split_invitations share JOIN account_details giver ON giver.id = share.invitee_user_id
     WHERE share.gift_id = ANY(${giftIds}::uuid[]) AND share.status = 'accepted'
    UNION ALL
    SELECT pledge.gift_id, giver.public_id, giver.name, giver.nickname, false AS revealed
      FROM money_pledges pledge JOIN account_details giver ON giver.id = pledge.giver_id
     WHERE pledge.gift_id = ANY(${giftIds}::uuid[])`
}

/** Someone whose participation was cancelled, to be told by e-mail. */
export interface CancelledParticipant {
  inviteeUserId: string | null
  inviteeEmail: string | null
  inviteeName: string | null
  inviteeLocale: string | null
  giftName: string
}

/** Open participations of one giver's split of a gift (cancelled when that giver releases everything). */
export async function listOpenParticipants(runner: QueryRunner, giftId: string, inviterId: string): Promise<CancelledParticipant[]> {
  return await runner<CancelledParticipant[]>`
    SELECT share.invitee_user_id, share.invitee_email, share.invitee_name, share.invitee_locale, COALESCE(gift.name, '') AS gift_name
      FROM split_invitations share JOIN gifts gift ON gift.id = share.gift_id
     WHERE share.gift_id = ${giftId} AND share.inviter_id = ${inviterId} AND share.status IN ('pending', 'accepted', 'suspended')`
}

/** Open participations in gifts the account owns or reserved (cancelled when it is blocked or deleted). */
export async function listParticipantsAffectedBy(runner: QueryRunner, userId: string): Promise<CancelledParticipant[]> {
  return await runner<CancelledParticipant[]>`
    SELECT share.invitee_user_id, share.invitee_email, share.invitee_name, share.invitee_locale, COALESCE(gift.name, '') AS gift_name
      FROM split_invitations share
      JOIN gifts gift ON gift.id = share.gift_id
     WHERE (share.inviter_id = ${userId} OR gift.owner_id = ${userId}) AND share.status IN ('pending', 'accepted')
       AND share.invitee_user_id IS DISTINCT FROM ${userId}`
}
