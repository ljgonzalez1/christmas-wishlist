import type { GiftPhotoAdded } from '#shared/contracts/gift'
import { createDeferredMessage } from '#shared/i18n/deferred-messages'
import { ValidationError } from '#server/core/errors/app-errors'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readRouteUuid } from '#server/core/http/input'
import { readMultipartForm } from '#server/core/http/multipart-form'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { buildViewer } from '#server/modules/auth/auth-context'
import { requireMember } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { addGiftPhoto, OWNER_PHOTO_CHANGES } from '#server/modules/gift-photos/gift-photo-service'
import { getGiftForViewer } from '#server/modules/gifts/gift-queries'

/** One more photo of an item (multipart "photo"), after the others: up to 7 with the main one. */
export default defineApiHandler(async (event): Promise<GiftPhotoAdded> => {
  await enforceRateLimit(event, { name: 'gift-photos', limit: 60, windowMs: 10 * 60_000 })
  const auth = await requireMember(event)
  const giftId = readRouteUuid(event)
  const form = await readMultipartForm(event, { fileField: 'photo' })
  if (!form.file) throw new ValidationError({ photo: createDeferredMessage('errors.photoMissing') })
  const photoId = await addGiftPhoto({ owner: auth.account, giftId, photo: { file: form.file, metadata: form.photoMetadata }, actor: buildRequestActor(event, auth), policy: OWNER_PHOTO_CHANGES })
  setResponseStatus(event, 201)
  return { photoId, gift: await getGiftForViewer(buildViewer(auth), giftId) }
}, { once: true })
