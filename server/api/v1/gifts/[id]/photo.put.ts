import type { Gift } from '#shared/contracts/gift'
import { createDeferredMessage } from '#shared/i18n/deferred-messages'
import { ValidationError } from '#server/core/errors/app-errors'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readRouteUuid } from '#server/core/http/input'
import { readMultipartForm } from '#server/core/http/multipart-form'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { buildViewer } from '#server/modules/auth/auth-context'
import { requireMember } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { getGiftForViewer } from '#server/modules/gifts/gift-queries'
import { replaceGiftPhoto } from '#server/modules/gifts/gift-service'

export default defineApiHandler(async (event): Promise<Gift> => {
  await enforceRateLimit(event, { name: 'gift-photo', limit: 30, windowMs: 10 * 60_000 })
  const auth = await requireMember(event)
  const giftId = readRouteUuid(event)
  const form = await readMultipartForm(event, { fileField: 'photo' })
  if (!form.file) throw new ValidationError({ photo: createDeferredMessage('errors.photoMissing') })
  await replaceGiftPhoto(auth.account, giftId, { file: form.file, metadata: form.photoMetadata }, buildRequestActor(event, auth))
  return await getGiftForViewer(buildViewer(auth), giftId)
})
