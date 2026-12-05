import type { ActionResult } from '#shared/contracts/common'
import { registrationCompleteSchema } from '#shared/validation/auth'
import { defineApiHandler } from '#server/core/http/api-handler'
import { validateInput } from '#server/core/http/input'
import { readMultipartForm } from '#server/core/http/multipart-form'
import { readRequestOrigin } from '#server/core/http/request-origin'
import { resolveRequestLocale } from '#server/core/i18n/request-locale'
import { translateForRequest } from '#server/core/i18n/request-translation'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { assertSiteOpen } from '#server/modules/auth/access-guards'
import { completeRegistration } from '#server/modules/registration/registration-service'

/** Last step: every value of the sign-up ("data" JSON + "avatar"); pending or active per the admin's setting. */
export default defineApiHandler(async (event): Promise<ActionResult> => {
  await enforceRateLimit(event, { name: 'register-complete', limit: 10, windowMs: 10 * 60_000 })
  await assertSiteOpen(null)
  const form = await readMultipartForm(event, { fileField: 'avatar' })
  const input = validateInput(registrationCompleteSchema, form.data)
  const avatar = form.file ? { file: form.file, metadata: form.photoMetadata } : null
  const status = await completeRegistration(input, avatar, resolveRequestLocale(event), readRequestOrigin(event))
  return { message: translateForRequest(event, status === 'active' ? 'api.registerActive' : 'api.registerDone') }
})
