import { defineApiHandler } from '#server/core/http/api-handler'
import { requireMember } from '#server/modules/auth/access-guards'
import { isExpectationsNoticePending } from '#server/modules/profile/expectations-service'

/** 16.9.0: whether the notice after signing up still waits to be accepted. */
export default defineApiHandler(async (event): Promise<{ pending: boolean }> => {
  const auth = await requireMember(event)
  return { pending: await isExpectationsNoticePending(auth.account.id) }
})
