import type { InfrastructureView } from '#shared/contracts/infrastructure'
import { storageUpdateSchema } from '#shared/validation/infrastructure'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { recordAudit } from '#server/modules/audit/audit-service'
import { assertCurrentPassword } from '#server/modules/credentials/password-change-service'
import { getInfrastructureView, updateStorage } from '#server/modules/infrastructure/infrastructure-service'

/** Another bucket or folder (photos already stored are not copied: move them first). Empty secret = keep. */
export default defineApiHandler(async (event): Promise<InfrastructureView> => {
  const auth = await requireAdmin(event)
  const { connection, currentPassword } = await readValidatedJson(event, storageUpdateSchema)
  await assertCurrentPassword(auth.account, currentPassword)
  await updateStorage(connection)
  await recordAudit(buildRequestActor(event, auth), 'infrastructure_updated', { type: 'settings', id: 'storage' })
  return await getInfrastructureView()
})
