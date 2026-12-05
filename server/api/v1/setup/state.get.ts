import type { SetupState } from '#shared/contracts/infrastructure'
import { isSetupComplete } from '#server/core/config/bootstrap-file'
import { hasDatabase } from '#server/core/database/connection'
import { defineApiHandler, preventCaching } from '#server/core/http/api-handler'

/** Whether the first-run setup is still to do (says nothing else without the setup code). */
export default defineApiHandler(async (event): Promise<SetupState> => {
  preventCaching(event)
  return { isPending: !isSetupComplete(), hasDatabase: hasDatabase() }
})
