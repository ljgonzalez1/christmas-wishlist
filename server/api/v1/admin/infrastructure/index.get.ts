import type { InfrastructureView } from '#shared/contracts/infrastructure'
import { defineApiHandler, preventCaching } from '#server/core/http/api-handler'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { getInfrastructureView } from '#server/modules/infrastructure/infrastructure-service'

/** Addresses, storage, database and site identity as saved (no secrets). */
export default defineApiHandler(async (event): Promise<InfrastructureView> => {
  preventCaching(event)
  await requireAdmin(event)
  return await getInfrastructureView()
})
