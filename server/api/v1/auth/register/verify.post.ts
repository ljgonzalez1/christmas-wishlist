import { registrationVerifySchema } from '#shared/validation/auth'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { assertSiteOpen } from '#server/modules/auth/access-guards'
import type { RegistrationTicket } from '#shared/contracts/account'
import { verifyRegistrationEmail } from '#server/modules/registration/registration-service'

/** Step 2: the code (or the link's token) proves the address; the answer allows completing the form. */
export default defineApiHandler(async (event): Promise<RegistrationTicket> => {
  await enforceRateLimit(event, { name: 'register-verify', limit: 20, windowMs: 10 * 60_000 })
  await assertSiteOpen(null)
  return await verifyRegistrationEmail(await readValidatedJson(event, registrationVerifySchema))
})
