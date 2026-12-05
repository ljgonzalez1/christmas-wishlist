import type { OfflinePhotoList } from '#shared/contracts/media'
import { defineApiHandler, preventCaching } from '#server/core/http/api-handler'
import { requireAuthentication } from '#server/modules/auth/access-guards'
import { listOfflinePhotos } from '#server/modules/images/offline-photos'

/** Every photo this person may see, for the installed app to keep on the device (see offline-photos). */
export default defineApiHandler(async (event): Promise<OfflinePhotoList> => {
  preventCaching(event)
  const auth = await requireAuthentication(event)
  return await listOfflinePhotos(auth)
})
