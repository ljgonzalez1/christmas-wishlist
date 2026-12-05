import type { GiftReminderSettings } from '#shared/domain/gift-reminders'
import type { ApiClient } from '../api/api-client'

/** The reminder stages (hidden minimums included): read and replaced as one table. */
export interface AdminReminderService {
  fetchReminderSettings(): Promise<GiftReminderSettings>
  replaceReminderSettings(settings: GiftReminderSettings): Promise<GiftReminderSettings>
}

export function createAdminReminderService(api: ApiClient): AdminReminderService {
  return {
    fetchReminderSettings: () => api.get<GiftReminderSettings>('/admin/reminders'),
    replaceReminderSettings: settings => api.put<GiftReminderSettings>('/admin/reminders', settings),
  }
}
