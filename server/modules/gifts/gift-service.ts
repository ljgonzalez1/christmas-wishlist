import { MAX_GIFTS_PER_USER } from '#shared/constants/limits'
import { buildUnrestrictedEditRules } from '#shared/domain/gift-edit-rules'
import type { GiftCreate, GiftUpdate } from '#shared/validation/gift'
import { getDatabase } from '#server/core/database/connection'
import { BadRequestError, LockedError, NotFoundError, UnprocessableContentError } from '#server/core/errors/app-errors'
import { getSiteSettings } from '../settings/site-settings-service'
import { prepareChangedGift, prepareNewGift } from './gift-field-rules'
import type { AuditActor } from '../audit/audit-actions'
import { recordAudit } from '../audit/audit-service'
import { assertNamesNotReserved } from '../accounts/reserved-names'
import { recordAdminGiftEdit } from '../admin-gifts/admin-gift-audit'
import { assertCategoryExists } from '../categories/category-service'
import { markImageInUse } from '../images/image-repository'
import { removeImage, type ImageOwner } from '../images/image-service'
import { hasKindPicture, queueChangedGiftCard, recordNewGiftArt, storeKindPicture, wakeArtDrawing } from '../card-art/art-service'
import { insertGiftHolderNotices } from '../notifications/notification-repository'
import { countOwnedGifts, deleteGift, findGift, findGiftForUpdate, insertGift, markGiftWithdrawn, updateGift } from './gift-repository'
import { updateGiftPhoto } from '../gift-photos/gift-photo-repository'
import { storeGiftPhoto, type PhotoUpload } from '../gift-photos/gift-photo-upload'
import { clampPledges } from '../money/money-pledge-repository'
import { assertKindFields, isGiftHeld } from './gift-kind-rules'
import { arePhotosChangeable, assertCommittedAmountsKept, assertGiftChangeAllowed, assertPhotosChangeable } from './gift-edit-guards'
import { assertGroupMoveAllowed, assignChangedGiftGroup, assignNewGiftGroup, isGroupChange } from '../gift-groups/gift-grouping'
import type { GiftRecord } from './gift-types'
import { buildNewGiftFields, mergeGiftFields } from './gift-fields-builder'

export type { PhotoUpload } from '../gift-photos/gift-photo-upload'

/**
 * A photo the owner may send: items only, and only while the admin does not hide photos. One sent with money or a
 * gift card is ignored (their fixed picture always wins; replacing it later is refused).
 */
function acceptPhoto(kind: GiftCreate['kind'], photo: PhotoUpload | null, isPhotoHidden: boolean): PhotoUpload | null {
  return isPhotoHidden || hasKindPicture(kind) ? null : photo
}

/**
 * @throws when the list is full, a required field is missing, an amount is above the maximum, the category does not
 * exist or the photo is unusable. Money and gift cards get their fixed picture.
 */
export async function createGift(owner: ImageOwner, giftId: string, input: GiftCreate, photo: PhotoUpload | null, actor: AuditActor): Promise<void> {
  if (await countOwnedGifts(getDatabase(), owner.id) >= MAX_GIFTS_PER_USER) {
    throw new UnprocessableContentError('errors.giftLimit', { max: MAX_GIFTS_PER_USER })
  }
  await assertNamesNotReserved({ name: input.name, newGroupName: input.newGroupName })
  const settings = await getSiteSettings()
  const acceptedPhoto = acceptPhoto(input.kind, photo, settings.giftFieldModes.item.photo === 'off')
  const fields = prepareNewGift(buildNewGiftFields(input), input, acceptedPhoto !== null, settings)
  assertKindFields(fields)
  await assertCategoryExists(fields.categoryId)
  const kindPicture = acceptedPhoto ? null : await storeKindPicture(owner, fields.kind)
  const photoId = acceptedPhoto ? await storeGiftPhoto(owner, acceptedPhoto) : kindPicture?.photoId ?? null
  await getDatabase().begin(async (transaction) => {
    const place = await assignNewGiftGroup(transaction, owner.id, input, fields, settings)
    await insertGift(transaction, { giftId, ownerId: owner.id, fields, photoId, place })
    if (photoId) await markImageInUse(transaction, photoId)
    if (kindPicture) await recordNewGiftArt(transaction, giftId, fields.kind, fields.url, kindPicture)
  })
  if (kindPicture) wakeArtDrawing()
  await recordAudit(actor, 'gift_created', { type: 'gift', id: giftId })
}

function assertOwnedGift(gift: GiftRecord | null, ownerId: string): asserts gift is GiftRecord {
  if (!gift || gift.ownerId !== ownerId) throw new NotFoundError('errors.giftNotFound')
}

/** How a change is made: by its owner (the default) or by the admin for the owner (16.6). */
export interface GiftChangeOptions {
  /**
   * The admin edits any field, whatever the rules say for members; whoever gives it is told exactly as when the owner
   * changes it (never that the admin did), the owner is not told, and the audit log records it as the admin's.
   */
  asAdmin?: boolean
}

/**
 * Only the owner edits, and only what the admin lets change now (shared/domain/gift-edit-rules: always, while nobody
 * reserved it, or never once saved); marking it as received is always allowed. Whoever claimed or shares it is told
 * about every change.
 */
export async function changeGift(ownerId: string, giftId: string, changes: GiftUpdate, actor: AuditActor, options: GiftChangeOptions = {}): Promise<void> {
  if (!options.asAdmin) await assertNamesNotReserved({ name: changes.name, newGroupName: changes.newGroupName })
  const settings = await getSiteSettings()
  const editRules = options.asAdmin ? buildUnrestrictedEditRules() : settings.giftEditRules
  const isLinkChanged = await getDatabase().begin(async (transaction): Promise<boolean> => {
    const gift = await findGiftForUpdate(transaction, giftId)
    assertOwnedGift(gift, ownerId)
    const isOnlyReceived = Object.keys(changes).every(field => field === 'received')
    assertGiftChangeAllowed(gift, changes, editRules)
    const mustTellHolders = !isOnlyReceived && isGiftHeld(gift)
    assertGroupMoveAllowed(gift, changes)
    // Changing group, the gift's own units start over (an option leaving takes one unit unless others are sent)
    const saved = isGroupChange(gift, changes) ? { ...gift, quantity: 1, partialOk: true, reservedTotal: gift.optionReservedTotal } : gift
    const fields = prepareChangedGift(saved, mergeGiftFields(saved, changes), changes, settings)
    assertKindFields(fields)
    if ('categoryId' in changes) await assertCategoryExists(fields.categoryId)
    await assertCommittedAmountsKept(transaction, gift, fields.amountMin)
    const place = await assignChangedGiftGroup(transaction, gift, changes, fields, settings)
    await updateGift(transaction, giftId, fields, place)
    if (fields.kind === 'money') await clampPledges(transaction, giftId, fields.amountMin!)
    if (mustTellHolders) await insertGiftHolderNotices(transaction, giftId, 'gift_changed')
    return fields.kind === 'giftcard' && fields.url !== gift.url
  })
  // A new company link: the card is drawn again in the background with that company's look
  if (isLinkChanged) await queueChangedGiftCard(giftId)
  if (!options.asAdmin) await recordAudit(actor, 'gift_updated', { type: 'gift', id: giftId })
  else await recordAdminGiftEdit(actor, giftId, ownerId, Object.keys(changes))
}

/** A free gift is deleted; a claimed one is only withdrawn (it is deleted once whoever claimed it releases it). */
export type GiftRemoval = 'deleted' | 'withdrawn'

interface RemovalStep {
  removal: GiftRemoval
  /** The deleted gift's photos (a withdrawn one keeps them until it is deleted) */
  photoIds: string[]
}

/** Only the owner removes. The answer looks the same either way unless owners may see claims. */
export async function removeGift(owner: ImageOwner, giftId: string, actor: AuditActor): Promise<GiftRemoval> {
  const step = await getDatabase().begin(async (transaction): Promise<RemovalStep> => {
    const gift = await findGiftForUpdate(transaction, giftId)
    assertOwnedGift(gift, owner.id)
    if (gift.withdrawnAt) throw new NotFoundError('errors.giftNotFound')
    if (!isGiftHeld(gift)) {
      await deleteGift(transaction, giftId)
      return { removal: 'deleted', photoIds: [gift.photoId, ...gift.morePhotoIds].filter((id): id is string => id !== null) }
    }
    await markGiftWithdrawn(transaction, giftId)
    await insertGiftHolderNotices(transaction, giftId, 'gift_withdrawn')
    return { removal: 'withdrawn', photoIds: [] }
  })
  for (const photoId of step.photoIds) await removeImage(owner.id, photoId)
  await recordAudit(actor, step.removal === 'deleted' ? 'gift_deleted' : 'gift_withdrawn', { type: 'gift', id: giftId })
  return step.removal
}

interface PhotoSwap {
  isSwapped: boolean
  previousPhotoId: string | null
}

/** The new photo is processed first; the swap only happens while the admin's rules still allow it (see gift-edit-guards). */
export async function replaceGiftPhoto(owner: ImageOwner, giftId: string, photo: PhotoUpload, actor: AuditActor): Promise<void> {
  const settings = await getSiteSettings()
  const current = await findGift(getDatabase(), giftId)
  assertOwnedGift(current, owner.id)
  if (current.withdrawnAt) throw new NotFoundError('errors.giftNotFound')
  if (hasKindPicture(current.kind)) throw new BadRequestError('errors.photoFixed')
  if (settings.giftFieldModes.item.photo === 'off') throw new BadRequestError('errors.photoHidden')
  assertPhotosChangeable(current, settings.giftEditRules)
  const photoId = await storeGiftPhoto(owner, photo)
  const swap = await getDatabase().begin(async (transaction): Promise<PhotoSwap> => {
    const gift = await findGiftForUpdate(transaction, giftId)
    if (!gift || gift.ownerId !== owner.id || gift.withdrawnAt || !arePhotosChangeable(gift, settings.giftEditRules)) return { isSwapped: false, previousPhotoId: null }
    await updateGiftPhoto(transaction, giftId, photoId)
    await markImageInUse(transaction, photoId)
    if (isGiftHeld(gift)) await insertGiftHolderNotices(transaction, giftId, 'gift_changed')
    return { isSwapped: true, previousPhotoId: gift.photoId }
  })
  if (!swap.isSwapped) {
    await removeImage(owner.id, photoId)
    throw new LockedError('errors.reservedDuringUpload')
  }
  await removeImage(owner.id, swap.previousPhotoId)
  await recordAudit(actor, 'gift_photo_updated', { type: 'gift', id: giftId })
}
