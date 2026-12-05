import type { ExtraGift } from '#shared/contracts/spending'
import { createDeferredMessage } from '#shared/i18n/deferred-messages'
import { ValidationError } from '#server/core/errors/app-errors'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readRouteUuid } from '#server/core/http/input'
import { readMultipartForm } from '#server/core/http/multipart-form'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { buildViewer } from '#server/modules/auth/auth-context'
import { requireMember } from '#server/modules/auth/access-guards'
import { getOwnExtraGift, replaceExtraGiftPhoto } from '#server/modules/extra-gifts/extra-gift-service'

export default defineApiHandler(async (event): Promise<ExtraGift> => {
  await enforceRateLimit(event, { name: 'extra-photo', limit: 30, windowMs: 10 * 60_000 })
  const auth = await requireMember(event)
  const extraGiftId = readRouteUuid(event)
  const form = await readMultipartForm(event, { fileField: 'photo' })
  if (!form.file) throw new ValidationError({ photo: createDeferredMessage('errors.photoMissing') })
  await replaceExtraGiftPhoto(auth.account, extraGiftId, { file: form.file, metadata: form.photoMetadata })
  return await getOwnExtraGift(buildViewer(auth), extraGiftId)
})
