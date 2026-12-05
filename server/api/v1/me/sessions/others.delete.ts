import type { ActionResult } from '#shared/contracts/common'
import { defineApiHandler } from '#server/core/http/api-handler'
import { translateForRequest } from '#server/core/i18n/request-translation'
import { assertNotImpersonating, requireAuthentication } from '#server/modules/auth/access-guards'
import { revokeOtherDeviceSessions } from '#server/modules/auth/sign-out-service'

/** Signs out every other device. */
export default defineApiHandler(async (event): Promise<ActionResult> => {
  const auth = await requireAuthentication(event, { allowPendingPasswordChange: true })
  assertNotImpersonating(auth)
  await revokeOtherDeviceSessions(event, auth)
  return { message: translateForRequest(event, 'common.doneOk') }
})
