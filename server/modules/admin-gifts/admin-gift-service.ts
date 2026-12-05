import type { AdminGiftGiver, AdminGiftPerspective, AdminGiftRow, AdminGiftView } from '#shared/contracts/admin-gifts'
import type { Gift } from '#shared/contracts/gift'
import type { GiftUpdate } from '#shared/validation/gift'
import { sanitizeText } from '#shared/text/sanitize-text'
import { getDatabase } from '#server/core/database/connection'
import { NotFoundError } from '#server/core/errors/app-errors'
import { getDisplayName } from '../accounts/account-names'
import type { Viewer } from '../accounts/account-types'
import type { AuditActor } from '../audit/audit-actions'
import { addGiftPhoto, sortGiftPhotos, ADMIN_PHOTO_CHANGES } from '../gift-photos/gift-photo-service'
import type { PhotoUpload } from '../gift-photos/gift-photo-upload'
import { findGift } from '../gifts/gift-repository'
import { getAnyGiftAs } from '../gifts/gift-queries'
import { changeGift } from '../gifts/gift-service'
import { buildImageUrl } from '../images/image-url'
import { listEveryExtra, listEveryWish, type AdminExtraRecord, type AdminWishRecord, type GiverRecord } from './admin-gift-repository'

/** The most rows of each source the admin's list shows (newest first). */
const MAX_ROWS = 1000
/**
 * Somebody who is not the owner and gives nothing: how any member sees a gift before choosing it. A fixed id that no
 * account has (ids are random v4 UUIDs).
 */
const ANY_GIVER_ID = '00000000-0000-0000-0000-000000000000'

function nameOf(person: { publicId: string | null, name: string | null, nickname: string | null }): string {
  return person.publicId ? getDisplayName({ publicId: person.publicId, name: person.name, nickname: person.nickname }) : sanitizeText(person.name ?? '')
}

function mapGiver(giver: GiverRecord): AdminGiftGiver {
  return { name: nameOf(giver), publicId: giver.publicId, quantity: giver.quantity, amount: giver.amount, status: giver.status }
}

function mapWish(record: AdminWishRecord): AdminGiftRow {
  return {
    id: record.id, source: 'wish', kind: record.kind, name: sanitizeText(record.name ?? ''),
    photoUrl: buildImageUrl('gifts', record.ownerPublicId, record.photoId),
    price: record.price, amountMin: record.amountMin, amountMax: record.amountMax, quantity: record.quantity, priority: record.priority,
    secondhandOk: record.secondhandOk, groupName: record.groupName ? sanitizeText(record.groupName) : null, groupId: record.groupId,
    ownerName: nameOf({ publicId: record.ownerPublicId, name: record.ownerName, nickname: record.ownerNickname }),
    ownerPublicId: record.ownerPublicId, ownerStatus: record.ownerStatus, recipientName: null,
    received: record.received, withdrawn: record.withdrawnAt !== null, extraStatus: null, givers: record.givers.map(mapGiver),
    createdAt: record.createdAt.toISOString(), updatedAt: record.updatedAt.toISOString(),
  }
}

function mapExtra(record: AdminExtraRecord): AdminGiftRow {
  const recipientName = record.recipientPublicId
    ? nameOf({ publicId: record.recipientPublicId, name: record.recipientName, nickname: record.recipientNickname })
    : sanitizeText(record.recipient)
  const giver = nameOf({ publicId: record.ownerPublicId, name: record.ownerName, nickname: record.ownerNickname })
  return {
    id: record.id, source: 'extra', kind: 'item', name: sanitizeText(record.name),
    photoUrl: buildImageUrl('gifts', record.ownerPublicId, record.photoId),
    price: record.price, amountMin: null, amountMax: null, quantity: 1, priority: null, secondhandOk: false, groupName: null, groupId: null,
    ownerName: giver, ownerPublicId: record.ownerPublicId, ownerStatus: record.ownerStatus, recipientName,
    received: false, withdrawn: false, extraStatus: record.status,
    givers: [{ name: giver, publicId: record.ownerPublicId, quantity: 1, amount: record.price, status: null }],
    createdAt: record.createdAt.toISOString(), updatedAt: record.updatedAt.toISOString(),
  }
}

/** Every gift of every member and every extra gift, newest first. */
export async function listAdminGifts(): Promise<AdminGiftRow[]> {
  const [wishes, extras] = await Promise.all([listEveryWish(getDatabase(), MAX_ROWS), listEveryExtra(getDatabase(), MAX_ROWS)])
  return [...wishes.map(mapWish), ...extras.map(mapExtra)]
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
}

async function findOwnerId(giftId: string): Promise<string> {
  const gift = await findGift(getDatabase(), giftId)
  if (!gift) throw new NotFoundError('errors.giftNotFound')
  return gift.ownerId
}

/** A member's gift as its owner sees it, or as any member who could give it (photos signed for the admin). */
export async function getAdminGiftView(giftId: string, perspective: AdminGiftPerspective, sessionId: string | null): Promise<AdminGiftView> {
  const viewer: Viewer = { userId: perspective === 'owner' ? await findOwnerId(giftId) : ANY_GIVER_ID, sessionId }
  return { perspective, gift: await getAnyGiftAs(viewer, giftId) }
}

/** The admin changes any field of a member's gift for them (gift-service: GiftChangeOptions.asAdmin). */
export async function changeGiftAsAdmin(giftId: string, changes: GiftUpdate, actor: AuditActor, sessionId: string | null): Promise<Gift> {
  const ownerId = await findOwnerId(giftId)
  await changeGift(ownerId, giftId, changes, actor, { asAdmin: true })
  return await getAnyGiftAs({ userId: ownerId, sessionId }, giftId)
}

export async function addGiftPhotoAsAdmin(giftId: string, photo: PhotoUpload, actor: AuditActor, sessionId: string | null): Promise<{ photoId: string, gift: Gift }> {
  const ownerId = await findOwnerId(giftId)
  const photoId = await addGiftPhoto({ owner: { id: ownerId }, giftId, photo, actor, policy: ADMIN_PHOTO_CHANGES })
  return { photoId, gift: await getAnyGiftAs({ userId: ownerId, sessionId }, giftId) }
}

export async function sortGiftPhotosAsAdmin(giftId: string, order: readonly string[], actor: AuditActor, sessionId: string | null): Promise<Gift> {
  const ownerId = await findOwnerId(giftId)
  await sortGiftPhotos({ ownerId, giftId, order, actor, policy: ADMIN_PHOTO_CHANGES })
  return await getAnyGiftAs({ userId: ownerId, sessionId }, giftId)
}
