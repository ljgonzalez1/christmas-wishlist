import type { KeyEntry } from '#shared/contracts/infrastructure'
import { setupKeysSchema } from '#shared/validation/infrastructure'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { requireSetupAccess } from '#server/modules/setup/setup-guard'
import { listSetupKeys, replaceSetupKeys } from '#server/modules/setup/setup-keys'

/** Replaces the app's keys typed or regenerated in the setup. */
export default defineApiHandler(async (event): Promise<KeyEntry[]> => {
  await requireSetupAccess(event)
  const { values } = await readValidatedJson(event, setupKeysSchema)
  await replaceSetupKeys(values)
  return listSetupKeys()
})
