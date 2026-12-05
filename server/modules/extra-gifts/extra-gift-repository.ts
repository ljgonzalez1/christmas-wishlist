import { TUNING } from '#shared/config/tuning'
import type { ExtraGiftStatus } from '#shared/constants/statuses'
import type { QueryRunner } from '#server/core/database/connection'

export interface ExtraGiftFields {
  /** A member of the app; null for anybody else */
  recipientUserId: string | null
  /** The person's name (for a member, their name when it was saved) */
  recipient: string
  name: string
  price: number
  url: string | null
  store: string | null
  notes: string | null
  status: ExtraGiftStatus
}

export interface ExtraGiftRecord extends ExtraGiftFields {
  id: string
  ownerPublicId: string
  /** The member's current public id and names (null when the gift is for somebody else or the member left) */
  recipientPublicId: string | null
  recipientAccountName: string | null
  recipientNickname: string | null
  photoId: string | null
  createdAt: Date
  updatedAt: Date
}

const MAX_LISTED = TUNING.serverModulesExtraGiftsExtraGiftRepository.MAX_LISTED

function selectExtraGifts(runner: QueryRunner) {
  return runner`
    SELECT extra.id, extra.recipient_user_id, extra.recipient, extra.name, extra.price, extra.url, extra.store, extra.notes, extra.status,
           extra.photo_id, extra.created_at, extra.updated_at, owner.public_id AS owner_public_id,
           member.public_id AS recipient_public_id, member.name AS recipient_account_name, member.nickname AS recipient_nickname
      FROM extra_gifts extra JOIN users owner ON owner.id = extra.user_id
      LEFT JOIN account_details member ON member.id = extra.recipient_user_id AND member.status = 'active'`
}

export async function listExtraGifts(runner: QueryRunner, ownerId: string): Promise<ExtraGiftRecord[]> {
  return await runner<ExtraGiftRecord[]>`
    ${selectExtraGifts(runner)}
     WHERE extra.user_id = ${ownerId} ORDER BY extra.created_at DESC LIMIT ${MAX_LISTED}`
}

export async function findExtraGift(runner: QueryRunner, ownerId: string, extraGiftId: string): Promise<ExtraGiftRecord | null> {
  const [row] = await runner<ExtraGiftRecord[]>`
    ${selectExtraGifts(runner)}
     WHERE extra.id = ${extraGiftId} AND extra.user_id = ${ownerId}`
  return row ?? null
}

export async function countExtraGifts(runner: QueryRunner, ownerId: string): Promise<number> {
  const [row] = await runner<{ total: number }[]>`SELECT count(*)::int AS total FROM extra_gifts WHERE user_id = ${ownerId}`
  return row?.total ?? 0
}

export async function insertExtraGift(runner: QueryRunner, extraGiftId: string, ownerId: string, fields: ExtraGiftFields, photoId: string | null): Promise<void> {
  await runner`
    INSERT INTO extra_gifts (id, user_id, recipient_user_id, recipient, name, price, url, store, notes, status, photo_id)
    VALUES (${extraGiftId}, ${ownerId}, ${fields.recipientUserId}, ${fields.recipient}, ${fields.name}, ${fields.price}, ${fields.url}, ${fields.store},
            ${fields.notes}, ${fields.status}, ${photoId})`
}

export async function updateExtraGift(runner: QueryRunner, extraGiftId: string, fields: ExtraGiftFields): Promise<void> {
  await runner`
    UPDATE extra_gifts SET recipient_user_id = ${fields.recipientUserId}, recipient = ${fields.recipient}, name = ${fields.name}, price = ${fields.price}, url = ${fields.url},
      store = ${fields.store}, notes = ${fields.notes}, status = ${fields.status}
    WHERE id = ${extraGiftId}`
}

export async function updateExtraGiftPhoto(runner: QueryRunner, extraGiftId: string, photoId: string): Promise<void> {
  await runner`UPDATE extra_gifts SET photo_id = ${photoId} WHERE id = ${extraGiftId}`
}

export async function deleteExtraGift(runner: QueryRunner, extraGiftId: string): Promise<void> {
  await runner`DELETE FROM extra_gifts WHERE id = ${extraGiftId}`
}

export async function rescaleExtraGiftPrices(runner: QueryRunner, factor: number, maximum: number): Promise<void> {
  await runner`UPDATE extra_gifts SET price = GREATEST(0, LEAST(${maximum}, ROUND(price::numeric * ${factor}::numeric)))::bigint WHERE price > 0`
}
