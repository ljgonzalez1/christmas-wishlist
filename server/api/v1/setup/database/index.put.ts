import type { ConnectionCheck } from '#shared/contracts/infrastructure'
import { databaseSaveSchema } from '#shared/validation/infrastructure'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { saveDatabaseConnection } from '#server/modules/setup/setup-database'
import { requireSetupAccess } from '#server/modules/setup/setup-guard'

/** Saves the database (optionally changing its password on the server first) and prepares its tables. */
export default defineApiHandler(async (event): Promise<ConnectionCheck> => {
  await requireSetupAccess(event)
  const { connection, newPassword } = await readValidatedJson(event, databaseSaveSchema)
  return await saveDatabaseConnection(connection, newPassword)
})
