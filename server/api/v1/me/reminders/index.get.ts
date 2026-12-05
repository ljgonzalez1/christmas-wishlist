import type { ReminderStatus } from '#shared/contracts/reminders'
import { defineApiHandler } from '#server/core/http/api-handler'
import { requireMember } from '#server/modules/auth/access-guards'
import { getReminderStatus } from '#server/modules/reminders/reminder-service'

/** The reminder to add gift options that applies now (read only; seen modals are reported with POST …/seen). */
export default defineApiHandler(async (event): Promise<ReminderStatus> => {
  const auth = await requireMember(event)
  return await getReminderStatus(auth.account)
})
