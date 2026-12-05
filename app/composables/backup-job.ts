import type { BackupJobView } from '#shared/contracts/backups'
import { useAdminBackupService } from './services'

/**
 * The backup or restore the admin follows (16.7.0), shared by the panel shown on every admin page and the backups
 * page: read every 1.5 s while it runs (the server answers from memory, also while the site is closed) and every few
 * seconds otherwise (an automatic backup appears by itself). A finished job stays until it is dismissed.
 */
const RUNNING_POLL_MS = 1500
const IDLE_POLL_MS = 10_000
export const BACKUP_FINISHED_EVENT = 'ln-backup-finished'

export function useBackupJob() {
  const job = useState<BackupJobView | null>('ln-backup-job', () => null)
  const dismissedId = useState<string | null>('ln-backup-dismissed', () => null)
  const service = useAdminBackupService()
  const isVisible = computed(() => !!job.value && (job.value.status === 'running' || job.value.id !== dismissedId.value))

  function showJob(next: BackupJobView | null): void {
    const previous = job.value
    job.value = next
    if (previous?.status === 'running' && next && next.id === previous.id && next.status !== 'running') window.dispatchEvent(new CustomEvent(BACKUP_FINISHED_EVENT, { detail: next }))
  }

  /** Polls while the component that called it is mounted. */
  function watchJob(): void {
    let timer: ReturnType<typeof setTimeout> | undefined
    let isStopped = false
    const schedule = (delayMs: number): void => {
      clearTimeout(timer)
      if (!isStopped) timer = setTimeout(() => void poll(), delayMs)
    }
    const poll = async (): Promise<void> => {
      try {
        showJob((await service.fetchJob()).job)
      }
      catch {
        // A moment without answer (the pool being reopened after a restore): the next turn reads it again
      }
      schedule(job.value?.status === 'running' ? RUNNING_POLL_MS : IDLE_POLL_MS)
    }
    // A job just started from this page: followed at once, not at the next idle turn
    watch(() => job.value?.status === 'running', (isRunning, wasRunning) => {
      if (isRunning && !wasRunning) schedule(RUNNING_POLL_MS)
    })
    onMounted(() => void poll())
    onBeforeUnmount(() => {
      isStopped = true
      clearTimeout(timer)
    })
  }

  function dismiss(): void {
    dismissedId.value = job.value?.id ?? null
  }

  return { job, isVisible, showJob, watchJob, dismiss }
}
