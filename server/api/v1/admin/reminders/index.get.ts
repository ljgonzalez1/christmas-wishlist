import type { GiftReminderSettings } from '#shared/domain/gift-reminders'
import { defineApiHandler } from '#server/core/http/api-handler'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { getGiftReminderSettings } from '#server/modules/reminders/reminder-settings'

/** The reminder stages, hidden minimums included (admin only). */
export default defineApiHandler(async (event): Promise<GiftReminderSettings> => {
  await requireAdmin(event)
  return await getGiftReminderSettings()
})
