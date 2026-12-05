import type { ReminderStatus } from '#shared/contracts/reminders'
import { isReadOnlyConnection, useConnectionState } from './connectivity'
import { useGiftListVersion } from './gift-dialogs'
import { useReminderService } from './services'
import { useSessionState } from './session-state'

/**
 * Reminders to add gift options (browser only): the status is read on load and whenever the person's gifts change;
 * each pending modal is shown once, in order, and reported as seen when closed.
 */
export function useGiftReminders() {
  const reminderService = useReminderService()
  const session = useSessionState()
  const connection = useConnectionState()
  const { version } = useGiftListVersion()
  const status = ref<ReminderStatus | null>(null)
  const dismissedModals = ref<string[]>([])

  const reminder = computed(() => status.value?.reminder ?? null)
  const currentModal = computed(() => reminder.value?.pendingModals.find(notice => !dismissedModals.value.includes(notice)) ?? null)
  const isWarningShown = computed(() => reminder.value?.showsWarning === true)

  async function refreshStatus(): Promise<void> {
    if (session.value.user?.role !== 'user' || isReadOnlyConnection(connection.value)) return
    try {
      status.value = await reminderService.fetchReminderStatus()
    }
    catch {
      // A reminder is never worth an error message: the next change tries again
    }
  }

  async function dismissCurrentModal(): Promise<void> {
    const notice = currentModal.value
    const stageId = reminder.value?.stageId
    if (!notice || !stageId) return
    dismissedModals.value = [...dismissedModals.value, notice]
    await reminderService.markReminderSeen({ stageId, notice }).catch(() => undefined)
  }

  onMounted(() => void refreshStatus())
  watch(version, () => void refreshStatus())

  return { status, reminder, currentModal, isWarningShown, dismissCurrentModal }
}
