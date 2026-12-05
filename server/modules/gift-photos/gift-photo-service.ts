import { warnOnFailure } from '#server/core/logging/failure-notes'
import { MAX_GIFT_PHOTOS } from '#shared/constants/limits'
import { createDeferredMessage } from '#shared/i18n/deferred-messages'
import { getDatabase } from '#server/core/database/connection'
import { buildUnrestrictedEditRules, type GiftEditRules } from '#shared/domain/gift-edit-rules'
import { BadRequestError, NotFoundError, UnprocessableContentError, ValidationError } from '#server/core/errors/app-errors'
import type { AuditActor } from '../audit/audit-actions'
import { recordAudit } from '../audit/audit-service'
import { hasKindPicture } from '../card-art/art-service'
import { assertPhotosChangeable } from '../gifts/gift-edit-guards'
import { isGiftHeld } from '../gifts/gift-kind-rules'
import { findGift, findGiftForUpdate } from '../gifts/gift-repository'
import { recordAdminGiftEdit } from '../admin-gifts/admin-gift-audit'
import type { GiftRecord } from '../gifts/gift-types'
import { markImageInUse } from '../images/image-repository'
import { insertGiftHolderNotices } from '../notifications/notification-repository'
import { removeImage, type ImageOwner } from '../images/image-service'
import { getSiteSettings } from '../settings/site-settings-service'
import { appendMorePhoto, markImagesInUse, replaceMorePhotos, updateGiftPhoto } from './gift-photo-repository'
import { storeGiftPhoto, type PhotoUpload } from './gift-photo-upload'

type PhotoMode = 'off' | 'optional' | 'recommended' | 'required'

/** Every photo of the gift, the main one first. */
export function listGiftPhotoIds(gift: Pick<GiftRecord, 'photoId' | 'morePhotoIds'>): string[] {
  return [gift.photoId, ...gift.morePhotoIds].filter((id): id is string => id !== null)
}

interface PhotoRules {
  photoMode: PhotoMode
  editRules: GiftEditRules
}

/**
 * Only the owner, on an item of theirs still on the list, while photos are on and the admin's rules let its photos
 * change now (always, while nobody reserved it, or never once saved: shared/domain/gift-edit-rules).
 */
function assertPhotosEditable(gift: GiftRecord | null, ownerId: string, rules: PhotoRules): asserts gift is GiftRecord {
  if (!gift || gift.ownerId !== ownerId || gift.withdrawnAt) throw new NotFoundError('errors.giftNotFound')
  if (hasKindPicture(gift.kind)) throw new BadRequestError('errors.photoFixed')
  if (rules.photoMode === 'off') throw new BadRequestError('errors.photoHidden')
  assertPhotosChangeable(gift, rules.editRules)
}

/**
 * Who changes the photos, and so which rules apply and how it is recorded (16.13.1: a policy instead of an
 * `asAdmin` flag). The owner: the members' edit rules, recorded as theirs. The admin for them (16.6): no edit rule
 * applies, and the change is recorded as the admin's (never shown to the member).
 */
export interface PhotoChangePolicy {
  selectEditRules: (memberRules: GiftEditRules) => GiftEditRules
  recordChange: (change: { actor: AuditActor, giftId: string, ownerId: string }) => Promise<void>
}

export const OWNER_PHOTO_CHANGES: PhotoChangePolicy = {
  selectEditRules: memberRules => memberRules,
  recordChange: async ({ actor, giftId }) => {
    await recordAudit(actor, 'gift_photo_updated', { type: 'gift', id: giftId })
  },
}

export const ADMIN_PHOTO_CHANGES: PhotoChangePolicy = {
  selectEditRules: () => buildUnrestrictedEditRules(),
  recordChange: async ({ actor, giftId, ownerId }) => {
    await recordAdminGiftEdit(actor, giftId, ownerId, ['photos'])
  },
}

async function readPhotoRules(policy: PhotoChangePolicy): Promise<PhotoRules> {
  const { giftFieldModes, giftEditRules } = await getSiteSettings()
  return { photoMode: giftFieldModes.item.photo, editRules: policy.selectEditRules(giftEditRules) }
}

export interface GiftPhotoAddition {
  owner: ImageOwner
  giftId: string
  photo: PhotoUpload
  actor: AuditActor
  policy: PhotoChangePolicy
}

export interface GiftPhotoOrder {
  ownerId: string
  giftId: string
  order: readonly string[]
  actor: AuditActor
  policy: PhotoChangePolicy
}

function assertRoomForPhoto(gift: GiftRecord): void {
  if (listGiftPhotoIds(gift).length >= MAX_GIFT_PHOTOS) throw new UnprocessableContentError('errors.photoLimit', { max: MAX_GIFT_PHOTOS })
}

/**
 * One more photo, after the others (the main one when the gift has none). It is processed before anything is locked;
 * if the gift changed meanwhile (claimed, full, removed) the photo is thrown away and the change refused.
 * @returns the new photo's id
 */
export async function addGiftPhoto({ owner, giftId, photo, actor, policy }: GiftPhotoAddition): Promise<string> {
  const rules = await readPhotoRules(policy)
  const current = await findGift(getDatabase(), giftId)
  assertPhotosEditable(current, owner.id, rules)
  assertRoomForPhoto(current)
  const photoId = await storeGiftPhoto(owner, photo)
  try {
    await getDatabase().begin(async (transaction): Promise<void> => {
      const gift = await findGiftForUpdate(transaction, giftId)
      assertPhotosEditable(gift, owner.id, rules)
      assertRoomForPhoto(gift)
      if (gift.photoId) await appendMorePhoto(transaction, giftId, photoId, gift.morePhotoIds.length + 1)
      else await updateGiftPhoto(transaction, giftId, photoId)
      await markImageInUse(transaction, photoId)
      if (isGiftHeld(gift)) await insertGiftHolderNotices(transaction, giftId, 'gift_changed')
    })
  }
  catch (error) {
    // 16.13.1: a failed clean-up is logged and never replaces the reason the photo was refused
    await removeImage(owner.id, photoId).catch(warnOnFailure('gift photo: the refused photo was not removed', { photoId }))
    throw error
  }
  await policy.recordChange({ actor, giftId, ownerId: owner.id })
  return photoId
}

/**
 * The gift's photos in a new order: the first becomes the main one. Photos of the gift left out are deleted; a photo
 * that is not the gift's is refused. Without any, the gift keeps no photo (unless the admin requires one).
 */
export async function sortGiftPhotos({ ownerId, giftId, order, actor, policy }: GiftPhotoOrder): Promise<void> {
  const rules = await readPhotoRules(policy)
  const removed = await getDatabase().begin(async (transaction): Promise<string[]> => {
    const gift = await findGiftForUpdate(transaction, giftId)
    assertPhotosEditable(gift, ownerId, rules)
    const current = listGiftPhotoIds(gift)
    if (order.some(id => !current.includes(id))) throw new BadRequestError('errors.photoNotOfGift')
    if (!order.length && current.length && rules.photoMode === 'required') {
      throw new ValidationError({ photo: createDeferredMessage('validation.required') })
    }
    await updateGiftPhoto(transaction, giftId, order[0] ?? null)
    await replaceMorePhotos(transaction, giftId, order.slice(1))
    await markImagesInUse(transaction, order)
    if (isGiftHeld(gift)) await insertGiftHolderNotices(transaction, giftId, 'gift_changed')
    return current.filter(id => !order.includes(id))
  })
  for (const photoId of removed) await removeImage(ownerId, photoId)
  await policy.recordChange({ actor, giftId, ownerId })
}
