import type { InfrastructureView } from '#shared/contracts/infrastructure'
import { networkUpdateSchema } from '#shared/validation/infrastructure'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { recordAudit } from '#server/modules/audit/audit-service'
import { assertCurrentPassword } from '#server/modules/credentials/password-change-service'
import { getInfrastructureView, updateNetwork } from '#server/modules/infrastructure/infrastructure-service'

/** Frontend, API and photo addresses, paths, CORS, proxies, cookie domain and the members' path template. */
export default defineApiHandler(async (event): Promise<InfrastructureView> => {
  const auth = await requireAdmin(event)
  const { network, currentPassword } = await readValidatedJson(event, networkUpdateSchema)
  await assertCurrentPassword(auth.account, currentPassword)
  await updateNetwork(event, network)
  await recordAudit(buildRequestActor(event, auth), 'infrastructure_updated', { type: 'settings', id: 'network' })
  return await getInfrastructureView()
})
