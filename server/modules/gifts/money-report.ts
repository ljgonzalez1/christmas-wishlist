import type { MoneyGivingRow } from '#shared/contracts/admin'
import { getDatabase } from '#server/core/database/connection'
import { getDisplayName } from '../accounts/account-names'

interface MoneyGivingRecord {
  kind: 'money' | 'giftcard'
  giftId: string
  giftName: string | null
  recipientPublicId: string
  recipientName: string | null
  recipientNickname: string | null
  giverPublicId: string
  giverName: string | null
  giverNickname: string | null
  amount: string | number
  at: Date
}

/**
 * Every money pledge and every claimed gift card (16.14.0: and the money and gift cards given with a pack, each with the
 * total of its units), with giver, recipient and amount (largest first). For the admin,
 * who sees past every privacy rule; members never get this list.
 */
export async function listMoneyGiving(): Promise<MoneyGivingRow[]> {
  const records = await getDatabase()<MoneyGivingRecord[]>`
    SELECT entry.kind, entry.gift_id, gift.name AS gift_name, owner.public_id AS recipient_public_id, owner.name AS recipient_name,
           owner.nickname AS recipient_nickname, giver.public_id AS giver_public_id, giver.name AS giver_name,
           giver.nickname AS giver_nickname, entry.amount, entry.at
      FROM (SELECT 'money' AS kind, pledge.gift_id, pledge.giver_id, pledge.amount, pledge.updated_at AS at FROM money_pledges pledge
            UNION ALL
            SELECT given.kind, reservation.gift_id, reservation.reserver_id, reservation.amount, reservation.reserved_at
              FROM gift_reservations reservation JOIN gifts given ON given.id = reservation.gift_id WHERE reservation.amount IS NOT NULL) entry
      JOIN gifts gift ON gift.id = entry.gift_id
      JOIN account_details owner ON owner.id = gift.owner_id
      JOIN account_details giver ON giver.id = entry.giver_id
     ORDER BY entry.amount DESC, entry.at`
  return records.map(record => ({
    kind: record.kind, giftId: record.giftId, giftName: record.giftName,
    recipientName: getDisplayName({ publicId: record.recipientPublicId, name: record.recipientName, nickname: record.recipientNickname }),
    recipientPublicId: record.recipientPublicId,
    giverName: getDisplayName({ publicId: record.giverPublicId, name: record.giverName, nickname: record.giverNickname }),
    giverPublicId: record.giverPublicId, amount: Number(record.amount), at: record.at.toISOString(),
  }))
}
