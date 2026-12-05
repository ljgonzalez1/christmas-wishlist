import type { GiftPhotoAdded } from '#shared/contracts/gift'
import { createDeferredMessage } from '#shared/i18n/deferred-messages'
import { ValidationError } from '#server/core/errors/app-errors'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readRouteUuid } from '#server/core/http/input'
import { readMultipartForm } from '#server/core/http/multipart-form'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { addGiftPhotoAsAdmin } from '#server/modules/admin-gifts/admin-gift-service'

/** One more photo of a member's item, added by the admin for them (multipart "photo"; stored as the member's). */
export default defineApiHandler(async (event): Promise<GiftPhotoAdded> => {
  await enforceRateLimit(event, { name: 'gift-photos', limit: 60, windowMs: 10 * 60_000 })
  const auth = await requireAdmin(event)
  const giftId = readRouteUuid(event)
  const form = await readMultipartForm(event, { fileField: 'photo' })
  if (!form.file) throw new ValidationError({ photo: createDeferredMessage('errors.photoMissing') })
  const added = await addGiftPhotoAsAdmin(giftId, { file: form.file, metadata: form.photoMetadata }, buildRequestActor(event, auth), auth.sessionId)
  setResponseStatus(event, 201)
  return added
}, { once: true })
