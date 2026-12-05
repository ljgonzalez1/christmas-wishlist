import type { MailLogEntry, MailSettingsSaved, MailSettingsView } from '#shared/contracts/admin'
import type { ActionResult, ItemList } from '#shared/contracts/common'
import type { z } from '#shared/validation/primitives'
import type { mailNotificationsSchema, mailSettingsSchema } from '#shared/validation/admin-site'
import type { ApiClient } from '../api/api-client'

export type MailSettingsRequest = z.input<typeof mailSettingsSchema>
export type MailNotificationsRequest = z.input<typeof mailNotificationsSchema>

/** Administration → Mail: transport, notifications, test message and delivery log. */
export interface AdminMailService {
  fetchMailSettings(): Promise<MailSettingsView>
  saveMailSettings(request: MailSettingsRequest): Promise<MailSettingsSaved>
  saveMailNotifications(request: MailNotificationsRequest): Promise<MailSettingsView>
  sendTestMail(recipient: string): Promise<ActionResult>
  listMailLog(): Promise<ItemList<MailLogEntry>>
}

export function createAdminMailService(api: ApiClient): AdminMailService {
  return {
    fetchMailSettings: () => api.get<MailSettingsView>('/admin/mail'),
    saveMailSettings: request => api.put<MailSettingsSaved>('/admin/mail', request),
    saveMailNotifications: request => api.put<MailSettingsView>('/admin/mail/notifications', request),
    sendTestMail: recipient => api.post<ActionResult>('/admin/mail/test', { to: recipient }),
    listMailLog: () => api.get<ItemList<MailLogEntry>>('/admin/mail/log'),
  }
}
