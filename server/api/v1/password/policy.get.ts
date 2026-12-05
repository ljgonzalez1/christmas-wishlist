import type { PasswordPolicyInfo } from '#shared/contracts/password'
import { defineApiHandler, preventCaching } from '#server/core/http/api-handler'
import { getPublicPolicyInfo } from '#server/modules/passwords/password-policy-views'

/** The members' password policy (public: the sign-up page needs it before there is a session). */
export default defineApiHandler(async (event): Promise<PasswordPolicyInfo> => {
  preventCaching(event)
  return await getPublicPolicyInfo()
})
