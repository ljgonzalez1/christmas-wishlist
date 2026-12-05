import type { PanelKeyEntry } from '#shared/contracts/infrastructure'
import { defineApiHandler, preventCaching } from '#server/core/http/api-handler'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { listPanelKeys } from '#server/modules/infrastructure/key-rotation-service'

/** The site's own keys: where they come from and a fingerprint (the values stay in the keys volume). */
export default defineApiHandler(async (event): Promise<PanelKeyEntry[]> => {
  preventCaching(event)
  await requireAdmin(event)
  return listPanelKeys()
})
