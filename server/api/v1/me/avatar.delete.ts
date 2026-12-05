import type { ActionResult } from '#shared/contracts/common'
import { defineApiHandler } from '#server/core/http/api-handler'
import { translateForRequest } from '#server/core/i18n/request-translation'
import { assertSiteOpen, requireAuthentication } from '#server/modules/auth/access-guards'
import { removeAvatar } from '#server/modules/profile/profile-service'

export default defineApiHandler(async (event): Promise<ActionResult> => {
  const auth = await requireAuthentication(event)
  await assertSiteOpen(auth)
  await removeAvatar(auth.account)
  return { message: translateForRequest(event, 'common.savedOk') }
})
