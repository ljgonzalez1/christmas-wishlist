import type { Gift } from '#shared/contracts/gift'
import { giftCreateSchema } from '#shared/validation/gift'
import { defineApiHandler } from '#server/core/http/api-handler'
import { createOnce, deriveCreatedId } from '#server/core/http/created-once'
import { validateInput } from '#server/core/http/input'
import { readMultipartForm } from '#server/core/http/multipart-form'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { buildViewer } from '#server/modules/auth/auth-context'
import { requireMember } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { getGiftForViewer } from '#server/modules/gifts/gift-queries'
import { createGift } from '#server/modules/gifts/gift-service'

/** A new gift: "data" (JSON) + "photo" (required only when the admin says so). */
export default defineApiHandler(async (event): Promise<Gift> => {
  await enforceRateLimit(event, { name: 'gift-create', limit: 40, windowMs: 10 * 60_000 })
  const auth = await requireMember(event)
  const form = await readMultipartForm(event, { fileField: 'photo' })
  const input = validateInput(giftCreateSchema, form.data)
  const giftId = deriveCreatedId(event, auth.account.id, 'gifts.create')
  const photo = form.file ? { file: form.file, metadata: form.photoMetadata } : null
  const gift = await createOnce(() => getGiftForViewer(buildViewer(auth), giftId), () => createGift(auth.account, giftId, input, photo, buildRequestActor(event, auth)))
  setResponseStatus(event, 201)
  return gift
}, { once: true })
