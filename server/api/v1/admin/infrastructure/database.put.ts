import type { InfrastructureView } from '#shared/contracts/infrastructure'
import { databaseUpdateSchema } from '#shared/validation/infrastructure'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { recordAudit } from '#server/modules/audit/audit-service'
import { assertCurrentPassword } from '#server/modules/credentials/password-change-service'
import { fillSavedDatabasePassword, getInfrastructureView } from '#server/modules/infrastructure/infrastructure-service'
import { saveDatabaseConnection } from '#server/modules/setup/setup-database'

/** Another connection to the same data (a copy or replica in sync) or a new password. Empty password = keep. */
export default defineApiHandler(async (event): Promise<InfrastructureView> => {
  const auth = await requireAdmin(event)
  const { connection, newPassword, currentPassword } = await readValidatedJson(event, databaseUpdateSchema)
  await assertCurrentPassword(auth.account, currentPassword)
  await recordAudit(buildRequestActor(event, auth), 'infrastructure_updated', { type: 'settings', id: 'database' })
  await saveDatabaseConnection(fillSavedDatabasePassword(connection), newPassword)
  return await getInfrastructureView()
})
