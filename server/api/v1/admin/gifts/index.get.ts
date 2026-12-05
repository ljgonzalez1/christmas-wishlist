import type { AdminGiftRow } from '#shared/contracts/admin-gifts'
import type { ItemList } from '#shared/contracts/common'
import { defineApiHandler, preventCaching } from '#server/core/http/api-handler'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { listAdminGifts } from '#server/modules/admin-gifts/admin-gift-service'

/** Every gift of every member and every extra gift (16.6), with who gives what (the page hides it until asked). */
export default defineApiHandler(async (event): Promise<ItemList<AdminGiftRow>> => {
  await requireAdmin(event)
  preventCaching(event)
  return { items: await listAdminGifts() }
})
