import { defineApiHandler, preventCaching } from '#server/core/http/api-handler'
import { requireMember } from '#server/modules/auth/access-guards'
import { getArtVersion } from '#server/modules/card-art/art-service'

/**
 * Changes whenever the server finished drawing a money or gift card picture: open pages compare it now and then and
 * refresh their lists (the new picture has a new address, so no cache shows the old one).
 */
export default defineApiHandler(async (event): Promise<{ version: string }> => {
  await requireMember(event)
  preventCaching(event)
  return { version: await getArtVersion() }
})
