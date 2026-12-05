import type { ActionResult } from '#shared/contracts/common'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readRouteUuid } from '#server/core/http/input'
import { translateForRequest } from '#server/core/i18n/request-translation'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { deleteMemberAccount } from '#server/modules/membership/admin-accounts-service'
import { findMemberAccount } from '#server/modules/membership/membership-lifecycle-service'

/** Deletes a member account with its gifts, photos and reservations. */
export default defineApiHandler(async (event): Promise<ActionResult> => {
  const auth = await requireAdmin(event)
  await deleteMemberAccount(await findMemberAccount(readRouteUuid(event)), buildRequestActor(event, auth))
  return { message: translateForRequest(event, 'api.accountDeleted') }
})
