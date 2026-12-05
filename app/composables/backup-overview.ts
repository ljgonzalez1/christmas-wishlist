import type { BackupEntry } from '#shared/contracts/backups'
import type { BackupSchedule } from '#shared/domain/backup-schedule'
import { listApiBases } from '#shared/network/api-bases'
import { loadPageData } from '~/utils/page-data'
import { readFailureMessage } from '~/utils/failure-message'
import { buildBackupDownloadUrl, uploadBackupFile } from '~/utils/backup-transfer'
import { BACKUP_FINISHED_EVENT, useBackupJob } from './backup-job'
import { useConfirmDialog } from './confirm-dialog'
import { useI18n } from './i18n'
import { useAdminBackupService } from './services'
import { useSiteSettings } from './site-settings'
import { useToast } from './toast'

/** Admin → Backups (16.7.0): the list and the schedule, and every action on them (each failure shown as a toast). */
export async function useBackupOverview() {
  const service = useAdminBackupService()
  const toast = useToast()
  const settings = useSiteSettings()
  const { translate } = useI18n()
  const { requestConfirmation } = useConfirmDialog()
  const { showJob } = useBackupJob()
  const isBusy = ref(false)
  const uploadPercent = ref<number | null>(null)
  const refreshOnFinish = (): void => void refreshOverview()
  onMounted(() => window.addEventListener(BACKUP_FINISHED_EVENT, refreshOnFinish))
  onBeforeUnmount(() => window.removeEventListener(BACKUP_FINISHED_EVENT, refreshOnFinish))
  const { data: overview, refresh: refreshOverview } = await useAsyncData('admin-backups', () => loadPageData(() => service.fetchOverview()))

  function readApiBase(): string {
    return listApiBases(settings.value.network, { host: window.location.host, origin: window.location.origin })[0] ?? '/api/v1'
  }

  async function runAction(action: () => Promise<unknown>): Promise<void> {
    if (isBusy.value) return
    isBusy.value = true
    try {
      const message = await action()
      if (typeof message === 'string' && message) toast.showSuccess(message)
      await refreshOverview()
    }
    catch (error) {
      toast.showError(readFailureMessage(error, translate('common.unknownError')))
    }
    finally {
      isBusy.value = false
    }
  }

  const startBackup = (): Promise<void> => runAction(async () => {
    showJob(await service.startBackup())
  })
  const startRestore = (entry: BackupEntry, keepPreviousAsBackup: boolean): Promise<void> => runAction(async () => {
    showJob(await service.startRestore(entry.id, keepPreviousAsBackup))
  })
  const rescan = (): Promise<void> => runAction(async () => (await service.rescan()).message)
  const saveSchedule = (schedule: BackupSchedule): Promise<void> => runAction(async () => (await service.saveSchedule(schedule)).message)

  async function deleteBackup(entry: BackupEntry): Promise<void> {
    const isConfirmed = await requestConfirmation({
      title: translate('backups.delete'), message: translate('backups.deleteConfirm', { name: entry.name }), confirmLabel: translate('backups.delete'), isDanger: true,
    })
    if (isConfirmed) await runAction(async () => (await service.deleteBackup(entry.id)).message)
  }

  function downloadBackup(entry: BackupEntry): void {
    window.location.assign(buildBackupDownloadUrl(readApiBase(), entry.id))
  }

  const uploadBackup = (file: File): Promise<void> => runAction(async () => {
    uploadPercent.value = 0
    try {
      return await uploadBackupFile(readApiBase(), file, (percent) => {
        uploadPercent.value = percent
      }, translate('common.unknownError'))
    }
    finally {
      uploadPercent.value = null
    }
  })

  return { overview, isBusy, uploadPercent, refreshOverview, startBackup, startRestore, rescan, saveSchedule, deleteBackup, downloadBackup, uploadBackup }
}
