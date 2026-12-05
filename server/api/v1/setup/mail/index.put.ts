import type { ActionResult } from '#shared/contracts/common'
import { mailSettingsSchema } from '#shared/validation/admin-site'
import { hasDatabase } from '#server/core/database/connection'
import { ConflictError } from '#server/core/errors/app-errors'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { translateForRequest } from '#server/core/i18n/request-translation'
import { saveMailSettings } from '#server/modules/mail/mail-settings-service'
import { requireSetupAccess } from '#server/modules/setup/setup-guard'

/** Saves the mail settings in the database; the next sub-step sends a test with them. */
export default defineApiHandler(async (event): Promise<ActionResult> => {
  await requireSetupAccess(event)
  if (!hasDatabase()) throw new ConflictError('errors.databaseFirst')
  await saveMailSettings(await readValidatedJson(event, mailSettingsSchema))
  return { message: translateForRequest(event, 'api.mailSaved') }
})
