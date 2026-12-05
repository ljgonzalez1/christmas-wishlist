import type { ReminderStatus } from '#shared/contracts/reminders'
import type { z } from '#shared/validation/primitives'
import type { reminderSeenSchema } from '#shared/validation/gift-reminders'
import type { ApiClient } from '../api/api-client'

export type ReminderSeenRequest = z.input<typeof reminderSeenSchema>

/** Reminders to add gift options before the event (stages set by the admin). */
export interface ReminderService {
  fetchReminderStatus(): Promise<ReminderStatus>
  markReminderSeen(request: ReminderSeenRequest): Promise<void>
}

export function createReminderService(api: ApiClient): ReminderService {
  return {
    fetchReminderStatus: () => api.get<ReminderStatus>('/me/reminders'),
    markReminderSeen: async (request) => {
      await api.post<null>('/me/reminders/seen', request)
    },
  }
}
