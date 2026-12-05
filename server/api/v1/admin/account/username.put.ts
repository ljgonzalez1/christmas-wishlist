import type { OwnAccount } from '#shared/contracts/account'
import { adminUsernameSchema } from '#shared/validation/admin-accounts'
import { getDatabase } from '#server/core/database/connection'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { mapToOwnAccount } from '#server/modules/accounts/account-mapper'
import { findAccountById } from '#server/modules/accounts/account-repository'
import { buildViewer } from '#server/modules/auth/auth-context'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { changeAdminUsername } from '#server/modules/credentials/username-change-service'

/** The admin changes its own username with its password; it stays signed in. */
export default defineApiHandler(async (event): Promise<OwnAccount> => {
  await enforceRateLimit(event, { name: 'admin-username', limit: 5, windowMs: 10 * 60_000 })
  const auth = await requireAdmin(event)
  const body = await readValidatedJson(event, adminUsernameSchema)
  await changeAdminUsername(auth.account, body.newUsername, body.currentPassword, buildRequestActor(event, auth))
  return mapToOwnAccount(await findAccountById(getDatabase(), auth.account.id) ?? auth.account, buildViewer(auth))
})
