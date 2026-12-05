import type { NotificationFeed } from '#shared/contracts/notification'
import { defineApiHandler, preventCaching } from '#server/core/http/api-handler'
import { requireMember } from '#server/modules/auth/access-guards'
import { getNotificationFeed } from '#server/modules/notifications/notification-service'

export default defineApiHandler(async (event): Promise<NotificationFeed> => {
  const auth = await requireMember(event)
  preventCaching(event)
  return await getNotificationFeed(auth.account.id)
})
