import type { ExtraGiftStatus, GiftKind, ReservationStatus } from '#shared/constants/statuses'
import type { QueryRunner } from '#server/core/database/connection'

/** A giver as stored (names resolved by the service). */
export interface GiverRecord {
  publicId: string | null
  name: string | null
  nickname: string | null
  quantity: number
  amount: number | null
  status: ReservationStatus | null
}

export interface AdminWishRecord {
  id: string
  kind: GiftKind
  name: string | null
  photoId: string | null
  price: number | null
  amountMin: number | null
  amountMax: number | null
  quantity: number
  priority: number
  secondhandOk: boolean
  groupName: string | null
  groupId: string | null
  ownerPublicId: string
  ownerName: string | null
  ownerNickname: string | null
  ownerStatus: string
  received: boolean
  withdrawnAt: Date | null
  givers: GiverRecord[]
  createdAt: Date
  updatedAt: Date
}

export interface AdminExtraRecord {
  id: string
  name: string
  photoId: string | null
  price: number
  ownerPublicId: string
  ownerName: string | null
  ownerNickname: string | null
  ownerStatus: string
  recipient: string
  recipientPublicId: string | null
  recipientName: string | null
  recipientNickname: string | null
  status: ExtraGiftStatus
  createdAt: Date
  updatedAt: Date
}

/** Every gift of every member (any state), newest first, with whoever gives it (reservations and pledges). */
export async function listEveryWish(runner: QueryRunner, limit: number): Promise<AdminWishRecord[]> {
  const rows = await runner<(Omit<AdminWishRecord, 'givers'> & { reservations: GiverRecord[] | null, pledges: GiverRecord[] | null })[]>`
    SELECT gift.id, gift.kind, gift.name, gift.photo_id, gift.price, gift.amount_min, gift.amount_max,
           CASE WHEN gift.group_id IS NULL THEN gift.quantity ELSE grp.quantity END AS quantity,
           gift.priority, gift.secondhand_ok, grp.name AS group_name, gift.group_id,
           owner.public_id AS owner_public_id, owner.name AS owner_name, owner.nickname AS owner_nickname, owner.status AS owner_status,
           gift.received, gift.withdrawn_at, gift.created_at, gift.updated_at,
           (SELECT json_agg(json_build_object('publicId', giver.public_id, 'name', giver.name, 'nickname', giver.nickname,
                                              'quantity', taken.quantity, 'amount', taken.amount, 'status', taken.status)
                            ORDER BY taken.reserved_at)
              FROM gift_reservations taken JOIN account_details giver ON giver.id = taken.reserver_id
             WHERE taken.gift_id = gift.id) AS reservations,
           (SELECT json_agg(json_build_object('publicId', giver.public_id, 'name', giver.name, 'nickname', giver.nickname,
                                              'quantity', 1, 'amount', pledge.amount, 'status', NULL)
                            ORDER BY pledge.created_at)
              FROM money_pledges pledge JOIN account_details giver ON giver.id = pledge.giver_id
             WHERE pledge.gift_id = gift.id) AS pledges
      FROM gifts gift
      JOIN account_details owner ON owner.id = gift.owner_id
      LEFT JOIN gift_groups grp ON grp.id = gift.group_id
     ORDER BY gift.created_at DESC
     LIMIT ${limit}`
  return rows.map(({ reservations, pledges, ...rest }) => ({ ...rest, givers: [...(reservations ?? []), ...(pledges ?? [])] }))
}

/** Every extra gift a member gives (private to that member: only the admin sees them all), newest first. */
export async function listEveryExtra(runner: QueryRunner, limit: number): Promise<AdminExtraRecord[]> {
  return await runner<AdminExtraRecord[]>`
    SELECT extra.id, extra.name, extra.photo_id, extra.price, extra.status, extra.recipient, extra.created_at, extra.updated_at,
           owner.public_id AS owner_public_id, owner.name AS owner_name, owner.nickname AS owner_nickname, owner.status AS owner_status,
           member.public_id AS recipient_public_id, member.name AS recipient_name, member.nickname AS recipient_nickname
      FROM extra_gifts extra
      JOIN account_details owner ON owner.id = extra.user_id
      LEFT JOIN account_details member ON member.id = extra.recipient_user_id
     ORDER BY extra.created_at DESC
     LIMIT ${limit}`
}
