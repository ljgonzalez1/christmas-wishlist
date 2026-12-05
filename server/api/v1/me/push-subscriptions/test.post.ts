import { defineApiHandler } from '#server/core/http/api-handler'
import { translateForRequest } from '#server/core/i18n/request-translation'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { requireAuthentication } from '#server/modules/auth/access-guards'
import { sendTestPush } from '#server/modules/push/push-service'

/** "It works": a notice to every browser of the signed-in person. */
export default defineApiHandler(async (event): Promise<{ delivered: number }> => {
  await enforceRateLimit(event, { name: 'push-test', limit: 5, windowMs: 10 * 60_000 })
  const auth = await requireAuthentication(event)
  const delivered = await sendTestPush(auth.account.id, { title: translateForRequest(event, 'push.testTitle'), body: translateForRequest(event, 'push.testBody') })
  return { delivered }
})
