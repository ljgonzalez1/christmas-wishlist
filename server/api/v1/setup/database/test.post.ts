import type { ConnectionCheck } from '#shared/contracts/infrastructure'
import { connectionTestSchema } from '#shared/validation/infrastructure'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { checkDatabaseConnection } from '#server/modules/setup/setup-database'
import { requireSetupAccess } from '#server/modules/setup/setup-guard'

/** Connects with what the setup typed (nothing is saved). */
export default defineApiHandler(async (event): Promise<ConnectionCheck> => {
  await requireSetupAccess(event)
  const { connection } = await readValidatedJson(event, connectionTestSchema)
  return await checkDatabaseConnection(connection)
})
