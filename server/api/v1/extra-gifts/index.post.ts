import type { ExtraGift } from '#shared/contracts/spending'
import { extraGiftCreateSchema } from '#shared/validation/extra-gift'
import { defineApiHandler } from '#server/core/http/api-handler'
import { createOnce, deriveCreatedId } from '#server/core/http/created-once'
import { validateInput } from '#server/core/http/input'
import { readMultipartForm } from '#server/core/http/multipart-form'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { buildViewer } from '#server/modules/auth/auth-context'
import { requireMember } from '#server/modules/auth/access-guards'
import { createExtraGift, getOwnExtraGift } from '#server/modules/extra-gifts/extra-gift-service'

/** A gift outside the lists: "data" (JSON) + optional "photo". */
export default defineApiHandler(async (event): Promise<ExtraGift> => {
  await enforceRateLimit(event, { name: 'extra-create', limit: 40, windowMs: 10 * 60_000 })
  const auth = await requireMember(event)
  const form = await readMultipartForm(event, { fileField: 'photo' })
  const input = validateInput(extraGiftCreateSchema, form.data)
  const extraGiftId = deriveCreatedId(event, auth.account.id, 'extra-gifts.create')
  const photo = form.file ? { file: form.file, metadata: form.photoMetadata } : null
  const extraGift = await createOnce(() => getOwnExtraGift(buildViewer(auth), extraGiftId), () => createExtraGift(auth.account, extraGiftId, input, photo))
  setResponseStatus(event, 201)
  return extraGift
}, { once: true })
