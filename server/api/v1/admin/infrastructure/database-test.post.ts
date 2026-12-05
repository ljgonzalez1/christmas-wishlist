import type { ConnectionCheck } from '#shared/contracts/infrastructure'
import { databaseReplacementTestSchema } from '#shared/validation/infrastructure'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { fillSavedDatabasePassword } from '#server/modules/infrastructure/infrastructure-service'
import { checkDatabaseConnection } from '#server/modules/setup/setup-database'

/** Connects with what the panel typed (nothing is saved; empty password = the saved one). */
export default defineApiHandler(async (event): Promise<ConnectionCheck> => {
  await requireAdmin(event)
  // Each test opens a connection to a typed address: limited so the panel cannot be used to scan a network
  await enforceRateLimit(event, { name: 'infrastructure-test', limit: 30, windowMs: 10 * 60_000 })
  const { connection } = await readValidatedJson(event, databaseReplacementTestSchema)
  return await checkDatabaseConnection(fillSavedDatabasePassword(connection))
})
