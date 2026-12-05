import { pushSubscriptionSchema } from '#shared/validation/push'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { requireAuthentication } from '#server/modules/auth/access-guards'
import { subscribeToPush } from '#server/modules/push/push-service'

/** This browser accepted notifications: its push address is saved for the signed-in person. */
export default defineApiHandler(async (event): Promise<{ devices: number }> => {
  await enforceRateLimit(event, { name: 'push-subscribe', limit: 30, windowMs: 10 * 60_000 })
  const auth = await requireAuthentication(event)
  const input = await readValidatedJson(event, pushSubscriptionSchema)
  return { devices: await subscribeToPush(auth.account.id, input, getRequestHeader(event, 'user-agent') ?? null) }
})
