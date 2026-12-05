import type { AdminStats, AdminSystemInfo, AuditEntry, LogCopyView, MoneyGivingRow, SystemAlertDetail } from '#shared/contracts/admin'
import type { ActionResult, ItemList } from '#shared/contracts/common'
import type { Category } from '#shared/contracts/gift'
import type { PublicSettings } from '#shared/contracts/settings'
import type { z } from '#shared/validation/primitives'
import type { categorySchema } from '#shared/validation/admin-site'
import type { ChangeSet } from '~/utils/object-diff'
import type { ApiClient } from '../api/api-client'

export type CategoryRequest = z.input<typeof categorySchema>

/** Administration: overview, site settings, categories, activity log, money given and system health. */
export interface AdminSiteService {
  fetchStats(): Promise<AdminStats>
  fetchSystemInfo(): Promise<AdminSystemInfo>
  dismissSystemAlert(fingerprint: string): Promise<ActionResult>
  /** One problem with its lines in the log */
  fetchSystemAlert(fingerprint: string): Promise<SystemAlertDetail>
  /** A copy of a log file on the photo address (random uuid, valid for a day) */
  publishLogFile(name: string): Promise<LogCopyView>
  listAuditEntries(): Promise<ItemList<AuditEntry>>
  /** Who gives whose money or gift card and how much */
  listMoneyGiving(): Promise<ItemList<MoneyGivingRow>>
  /** Only the settings that changed */
  updateSiteSettings(changes: ChangeSet): Promise<PublicSettings>
  createCategory(request: CategoryRequest): Promise<ItemList<Category>>
  updateCategory(categoryId: number, request: CategoryRequest): Promise<ItemList<Category>>
  deleteCategory(categoryId: number): Promise<ItemList<Category>>
}

export function createAdminSiteService(api: ApiClient): AdminSiteService {
  return {
    fetchStats: () => api.get<AdminStats>('/admin/stats'),
    fetchSystemInfo: () => api.get<AdminSystemInfo>('/admin/system'),
    dismissSystemAlert: fingerprint => api.delete<ActionResult>('/admin/system/alerts', { fingerprint }),
    fetchSystemAlert: fingerprint => api.get<SystemAlertDetail>(`/admin/system/alerts/${encodeURIComponent(fingerprint)}`),
    publishLogFile: name => api.post<LogCopyView>('/admin/system/logs', { name }),
    listAuditEntries: () => api.get<ItemList<AuditEntry>>('/admin/audit'),
    listMoneyGiving: () => api.get<ItemList<MoneyGivingRow>>('/admin/money'),
    updateSiteSettings: request => api.patch<PublicSettings>('/admin/settings', request),
    createCategory: request => api.post<ItemList<Category>>('/admin/categories', request),
    updateCategory: (categoryId, request) => api.put<ItemList<Category>>(`/admin/categories/${categoryId}`, request),
    deleteCategory: categoryId => api.delete<ItemList<Category>>(`/admin/categories/${categoryId}`),
  }
}
