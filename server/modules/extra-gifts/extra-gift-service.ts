import type { ExtraGift } from '#shared/contracts/spending'
import { MAX_GIFTS_PER_USER } from '#shared/constants/limits'
import { sanitizeText } from '#shared/text/sanitize-text'
import { sanitizeUrl } from '#shared/text/url'
import type { ExtraGiftCreate, ExtraGiftUpdate } from '#shared/validation/extra-gift'
import { getDatabase } from '#server/core/database/connection'
import { NotFoundError, UnprocessableContentError } from '#server/core/errors/app-errors'
import { createImageId } from '#server/core/security/tokens'
import type { Viewer } from '../accounts/account-types'
import { assertNamesNotReserved } from '../accounts/reserved-names'
import type { PhotoUpload } from '../gifts/gift-service'
import { processUploadedGiftPhoto } from '../gift-photos/gift-photo-upload'
import { markImageInUse } from '../images/image-repository'
import { removeImage, storeImage, type ImageOwner } from '../images/image-service'
import { buildImageUrl } from '../images/image-url'
import { getDisplayName } from '../accounts/account-names'
import { resolveExtraRecipient, type ExtraRecipient } from './extra-gift-recipient'
import {
  countExtraGifts, deleteExtraGift, findExtraGift, insertExtraGift, listExtraGifts, updateExtraGift, updateExtraGiftPhoto,
  type ExtraGiftFields, type ExtraGiftRecord,
} from './extra-gift-repository'

/** Gifts for people outside the lists (or not on them), tracked privately: only their creator sees them. */
function mapToExtraGift(record: ExtraGiftRecord): ExtraGift {
  const member = record.recipientPublicId ? { publicId: record.recipientPublicId, name: record.recipientAccountName, nickname: record.recipientNickname } : null
  return {
    id: record.id,
    recipient: member ? getDisplayName(member) : sanitizeText(record.recipient),
    recipientPublicId: member?.publicId ?? null,
    name: sanitizeText(record.name),
    price: record.price,
    url: record.url ? sanitizeUrl(record.url) : null,
    store: sanitizeText(record.store) || null,
    notes: sanitizeText(record.notes, { multiline: true }) || null,
    photoUrl: buildImageUrl('gifts', record.ownerPublicId, record.photoId),
    status: record.status,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  }
}

export async function listOwnExtraGifts(viewer: Viewer): Promise<ExtraGift[]> {
  return (await listExtraGifts(getDatabase(), viewer.userId)).map(record => mapToExtraGift(record))
}

async function findOwnExtraGift(ownerId: string, extraGiftId: string): Promise<ExtraGiftRecord> {
  const record = await findExtraGift(getDatabase(), ownerId, extraGiftId)
  if (!record) throw new NotFoundError('errors.extraNotFound')
  return record
}

export async function getOwnExtraGift(viewer: Viewer, extraGiftId: string): Promise<ExtraGift> {
  return mapToExtraGift(await findOwnExtraGift(viewer.userId, extraGiftId))
}

async function storeExtraPhoto(owner: ImageOwner, photo: PhotoUpload): Promise<string> {
  const imageId = createImageId()
  await storeImage(owner, { imageId, kind: 'extra', image: await processUploadedGiftPhoto(photo.file.data), metadata: photo.metadata })
  return imageId
}

export async function createExtraGift(owner: ImageOwner, extraGiftId: string, input: ExtraGiftCreate, photo: PhotoUpload | null): Promise<void> {
  if (await countExtraGifts(getDatabase(), owner.id) >= MAX_GIFTS_PER_USER) throw new UnprocessableContentError('errors.extraLimit', { max: MAX_GIFTS_PER_USER })
  await assertNamesNotReserved({ name: input.name, recipient: input.recipient })
  const recipient = await resolveExtraRecipient(owner.id, input.recipientPublicId ?? null, input.recipient ?? null)
  const photoId = photo ? await storeExtraPhoto(owner, photo) : null
  const fields: ExtraGiftFields = {
    ...recipient, name: input.name, price: input.price ?? 0, url: input.url ?? null, store: input.store ?? null,
    notes: input.notes ?? null, status: input.status,
  }
  await getDatabase().begin(async (transaction) => {
    await insertExtraGift(transaction, extraGiftId, owner.id, fields, photoId)
    if (photoId) await markImageInUse(transaction, photoId)
  })
}

/** Changing who it is for replaces both the member and the name; otherwise they stay as they were. */
async function chooseRecipient(ownerId: string, current: ExtraGiftRecord, changes: ExtraGiftUpdate): Promise<ExtraRecipient> {
  if (!('recipientPublicId' in changes) && !('recipient' in changes)) return { recipientUserId: current.recipientUserId, recipient: current.recipient }
  return await resolveExtraRecipient(ownerId, changes.recipientPublicId ?? null, changes.recipient ?? null)
}

export async function changeExtraGift(ownerId: string, extraGiftId: string, changes: ExtraGiftUpdate): Promise<void> {
  const current = await findOwnExtraGift(ownerId, extraGiftId)
  await assertNamesNotReserved({ name: changes.name, recipient: changes.recipient })
  const pick = <TValue>(field: keyof ExtraGiftUpdate, changed: TValue | undefined, existing: TValue): TValue => (field in changes ? (changed ?? null) as TValue : existing)
  await updateExtraGift(getDatabase(), extraGiftId, {
    ...await chooseRecipient(ownerId, current, changes),
    name: changes.name ?? current.name,
    price: pick('price', changes.price, current.price) ?? 0,
    url: pick('url', changes.url, current.url),
    store: pick('store', changes.store, current.store),
    notes: pick('notes', changes.notes, current.notes),
    status: changes.status ?? current.status,
  })
}

export async function replaceExtraGiftPhoto(owner: ImageOwner, extraGiftId: string, photo: PhotoUpload): Promise<void> {
  const current = await findOwnExtraGift(owner.id, extraGiftId)
  const photoId = await storeExtraPhoto(owner, photo)
  await getDatabase().begin(async (transaction) => {
    await updateExtraGiftPhoto(transaction, extraGiftId, photoId)
    await markImageInUse(transaction, photoId)
  })
  await removeImage(owner.id, current.photoId)
}

export async function removeExtraGift(owner: ImageOwner, extraGiftId: string): Promise<void> {
  const current = await findOwnExtraGift(owner.id, extraGiftId)
  await deleteExtraGift(getDatabase(), extraGiftId)
  await removeImage(owner.id, current.photoId)
}
