import type { ActiveSession } from '#shared/contracts/account'
import type { ItemList } from '#shared/contracts/common'
import { defineApiHandler, preventCaching } from '#server/core/http/api-handler'
import { requireAuthentication } from '#server/modules/auth/access-guards'
import { listDeviceSessions } from '#server/modules/auth/session-queries'

/** My open sessions on every device. */
export default defineApiHandler(async (event): Promise<ItemList<ActiveSession>> => {
  const auth = await requireAuthentication(event, { allowPendingPasswordChange: true })
  preventCaching(event)
  return { items: await listDeviceSessions(auth) }
})
