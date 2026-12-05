import type { KeyEntry } from '#shared/contracts/infrastructure'
import { defineApiHandler, preventCaching } from '#server/core/http/api-handler'
import { requireSetupAccess } from '#server/modules/setup/setup-guard'
import { listSetupKeys } from '#server/modules/setup/setup-keys'

/** The generated keys, to copy them (they also stay in the keys volume). */
export default defineApiHandler(async (event): Promise<KeyEntry[]> => {
  preventCaching(event)
  await requireSetupAccess(event)
  return listSetupKeys()
})
