import type { DisplayPreferences } from '#shared/domain/display-preferences'
import { displayPreferencesSchema } from '#shared/validation/profile'
import { getDatabase } from '#server/core/database/connection'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { findAccountById } from '#server/modules/accounts/account-repository'
import { requireAuthentication } from '#server/modules/auth/access-guards'
import { saveDisplayPreferences } from '#server/modules/profile/profile-service'
import { DEFAULT_DISPLAY_PREFERENCES } from '#shared/domain/display-preferences'

/** Display preferences that follow the account across devices (each device may still override them). */
export default defineApiHandler(async (event): Promise<DisplayPreferences> => {
  const auth = await requireAuthentication(event, { allowPendingPasswordChange: true })
  await saveDisplayPreferences(auth.account, await readValidatedJson(event, displayPreferencesSchema))
  return (await findAccountById(getDatabase(), auth.account.id))?.displayPreferences ?? DEFAULT_DISPLAY_PREFERENCES
})
