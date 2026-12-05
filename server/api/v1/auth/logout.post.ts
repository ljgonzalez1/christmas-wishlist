import type { ActionResult } from '#shared/contracts/common'
import { defineApiHandler } from '#server/core/http/api-handler'
import { translateForRequest } from '#server/core/i18n/request-translation'
import { signOut } from '#server/modules/auth/sign-out-service'

export default defineApiHandler(async (event): Promise<ActionResult> => {
  await signOut(event)
  return { message: translateForRequest(event, 'auth.signedOut') }
})
