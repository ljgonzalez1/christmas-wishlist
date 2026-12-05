import { defineApiHandler } from '#server/core/http/api-handler'
import { requireMember } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { acceptExpectationsNotice } from '#server/modules/profile/expectations-service'

/** 16.9.0: the member accepted that nothing on a list is promised. */
export default defineApiHandler(async (event): Promise<{ pending: false }> => {
  const auth = await requireMember(event)
  await acceptExpectationsNotice(auth.account.id, buildRequestActor(event, auth))
  return { pending: false }
})
