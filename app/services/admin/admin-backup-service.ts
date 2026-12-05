import type { BackupJobView, BackupOverview } from '#shared/contracts/backups'
import type { ActionResult } from '#shared/contracts/common'
import type { BackupSchedule } from '#shared/domain/backup-schedule'
import type { ApiClient } from '../api/api-client'

/** Backups (16.7.0): the list, the schedule, the running job and the actions on them. */
export interface AdminBackupService {
  fetchOverview(): Promise<BackupOverview>
  fetchJob(): Promise<{ job: BackupJobView | null }>
  startBackup(): Promise<BackupJobView>
  startRestore(id: string, keepPreviousAsBackup: boolean): Promise<BackupJobView>
  deleteBackup(id: string): Promise<ActionResult>
  rescan(): Promise<ActionResult>
  saveSchedule(schedule: BackupSchedule): Promise<ActionResult>
}

export function createAdminBackupService(api: ApiClient): AdminBackupService {
  return {
    fetchOverview: () => api.get<BackupOverview>('/admin/backups'),
    fetchJob: () => api.get<{ job: BackupJobView | null }>('/admin/backups/job'),
    startBackup: () => api.post<BackupJobView>('/admin/backups'),
    startRestore: (id, keepPreviousAsBackup) => api.post<BackupJobView>(`/admin/backups/${encodeURIComponent(id)}/restore`, { keepPreviousAsBackup }),
    deleteBackup: id => api.delete<ActionResult>(`/admin/backups/${encodeURIComponent(id)}`),
    rescan: () => api.post<ActionResult>('/admin/backups/rescan'),
    saveSchedule: schedule => api.put<ActionResult>('/admin/backups/schedule', schedule),
  }
}
