import type { OwnAccount } from '#shared/contracts/account'
import { profileUpdateSchema } from '#shared/validation/profile'
import { getDatabase } from '#server/core/database/connection'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { mapToOwnAccount } from '#server/modules/accounts/account-mapper'
import { findAccountById } from '#server/modules/accounts/account-repository'
import { buildViewer } from '#server/modules/auth/auth-context'
import { assertSiteOpen, requireAuthentication } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { writeLocaleCookie } from '#server/modules/profile/locale-cookie'
import { updateOwnProfile } from '#server/modules/profile/profile-service'

/** My profile. The admin (not a member) only has a name, a nickname, a phone and a language. */
export default defineApiHandler(async (event): Promise<OwnAccount> => {
  const auth = await requireAuthentication(event)
  await assertSiteOpen(auth)
  const body = await readValidatedJson(event, profileUpdateSchema)
  await updateOwnProfile(auth.account, body, buildRequestActor(event, auth))
  if (body.locale !== undefined) writeLocaleCookie(event, body.locale)
  const updated = await findAccountById(getDatabase(), auth.account.id)
  return mapToOwnAccount(updated ?? auth.account, buildViewer(auth))
})
