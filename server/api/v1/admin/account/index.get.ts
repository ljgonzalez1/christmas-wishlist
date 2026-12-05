import type { OwnAccount } from '#shared/contracts/account'
import { defineApiHandler, preventCaching } from '#server/core/http/api-handler'
import { mapToOwnAccount } from '#server/modules/accounts/account-mapper'
import { buildViewer } from '#server/modules/auth/auth-context'
import { requireAdmin } from '#server/modules/auth/access-guards'

/** The admin's own account (username immutable, from .env). */
export default defineApiHandler(async (event): Promise<OwnAccount> => {
  const auth = await requireAdmin(event)
  preventCaching(event)
  return mapToOwnAccount(auth.account, buildViewer(auth))
})
