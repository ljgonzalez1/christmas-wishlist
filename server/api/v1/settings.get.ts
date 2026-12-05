import type { PublicSettings } from '#shared/contracts/settings'
import { defineApiHandler, preventCaching } from '#server/core/http/api-handler'
import { getPublicSettings } from '#server/modules/system/public-settings-service'

export default defineApiHandler(async (event): Promise<PublicSettings> => {
  preventCaching(event)
  return await getPublicSettings()
})
