import type { SetupCompleted } from '#shared/contracts/infrastructure'
import { setupFinishSchema } from '#shared/validation/infrastructure'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { finishSetup } from '#server/modules/setup/setup-finish'
import { requireSetupAccess } from '#server/modules/setup/setup-guard'

/** The last step: everything else at once; the administrator comes back signed in. */
export default defineApiHandler(async (event): Promise<SetupCompleted> => {
  await requireSetupAccess(event)
  return await finishSetup(event, await readValidatedJson(event, setupFinishSchema))
})
