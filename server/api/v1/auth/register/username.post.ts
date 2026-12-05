import { usernameAvailabilitySchema } from '#shared/validation/auth'
import type { UsernameAvailability } from '#shared/contracts/account'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { assertSiteOpen } from '#server/modules/auth/access-guards'
import { checkUsernameAvailability } from '#server/modules/registration/username-availability-service'

/** Sign-up: is the typed username free? Needs the step-2 ticket; one username per request, never a list. */
export default defineApiHandler(async (event): Promise<UsernameAvailability> => {
  await enforceRateLimit(event, { name: 'register-username', limit: 90, windowMs: 10 * 60_000 })
  await assertSiteOpen(null)
  const body = await readValidatedJson(event, usernameAvailabilitySchema)
  return await checkUsernameAvailability(body.registrationToken, body.username)
})
