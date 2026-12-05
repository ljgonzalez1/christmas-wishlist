import { TUNING } from '#shared/config/tuning'
import { startRepeatingTask } from '#server/core/async/repeating-task'
import { sendDueReminderNotifications } from './reminder-service'

/** @returns the timer, so the process can stop it on shutdown */
export function startReminderSchedule(): NodeJS.Timeout {
  return startRepeatingTask('gift reminders', TUNING.serverModulesRemindersReminderSchedule.CHECK_INTERVAL_MS, sendDueReminderNotifications)
}
