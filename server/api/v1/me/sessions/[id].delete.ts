import type { ActionResult } from '#shared/contracts/common'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readRouteUuid } from '#server/core/http/input'
import { translateForRequest } from '#server/core/i18n/request-translation'
import { assertNotImpersonating, requireAuthentication } from '#server/modules/auth/access-guards'
import { revokeDeviceSession } from '#server/modules/auth/sign-out-service'

export default defineApiHandler(async (event): Promise<ActionResult> => {
  const auth = await requireAuthentication(event, { allowPendingPasswordChange: true })
  assertNotImpersonating(auth)
  await revokeDeviceSession(event, auth, readRouteUuid(event))
  return { message: translateForRequest(event, 'common.doneOk') }
})
