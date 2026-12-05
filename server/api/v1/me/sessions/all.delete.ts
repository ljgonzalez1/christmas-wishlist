import type { ActionResult } from '#shared/contracts/common'
import { defineApiHandler } from '#server/core/http/api-handler'
import { translateForRequest } from '#server/core/i18n/request-translation'
import { assertNotImpersonating, requireAuthentication } from '#server/modules/auth/access-guards'
import { revokeEveryDeviceSession } from '#server/modules/auth/sign-out-service'

/** 16.11.1: signs out on every device, this one included (the profile's button; signing out elsewhere only ends one). */
export default defineApiHandler(async (event): Promise<ActionResult> => {
  const auth = await requireAuthentication(event, { allowPendingPasswordChange: true })
  assertNotImpersonating(auth)
  await revokeEveryDeviceSession(event, auth)
  return { message: translateForRequest(event, 'auth.signedOut') }
})
