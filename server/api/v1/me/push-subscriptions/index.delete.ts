import { pushUnsubscribeSchema } from '#shared/validation/push'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { requireAuthentication } from '#server/modules/auth/access-guards'
import { unsubscribeFromPush } from '#server/modules/push/push-service'

/** This browser stops receiving notifications (turned off, or signing out). */
export default defineApiHandler(async (event): Promise<{ removed: true }> => {
  const auth = await requireAuthentication(event, { allowPendingPasswordChange: true })
  await unsubscribeFromPush(auth.account.id, (await readValidatedJson(event, pushUnsubscribeSchema)).endpoint)
  return { removed: true }
})
