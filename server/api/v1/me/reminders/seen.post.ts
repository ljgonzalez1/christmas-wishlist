import { reminderSeenSchema } from '#shared/validation/gift-reminders'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { requireMember } from '#server/modules/auth/access-guards'
import { markReminderSeen } from '#server/modules/reminders/reminder-service'

/** The person closed a reminder modal: it is not shown again this season. */
export default defineApiHandler(async (event): Promise<void> => {
  const auth = await requireMember(event)
  const body = await readValidatedJson(event, reminderSeenSchema)
  await markReminderSeen(auth.account, body.stageId, body.notice)
  setResponseStatus(event, 204)
})
