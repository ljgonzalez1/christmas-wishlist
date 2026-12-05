import type { SetupDefaults } from '#shared/contracts/infrastructure'
import { defineApiHandler, preventCaching } from '#server/core/http/api-handler'
import { buildSetupDefaults } from '#server/modules/setup/setup-defaults'
import { requireSetupAccess } from '#server/modules/setup/setup-guard'

/** The starting value of every setup field (Docker's services, the generated keys, or what was saved before). */
export default defineApiHandler(async (event): Promise<SetupDefaults> => {
  preventCaching(event)
  await requireSetupAccess(event)
  return buildSetupDefaults(event)
})
