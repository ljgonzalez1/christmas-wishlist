import type { ActiveSession } from '#shared/contracts/account'
import { describeDevice } from '#shared/text/user-agent'
import { loadPageData } from '~/utils/page-data'
import { readFailureMessage } from '~/utils/failure-message'
import { useConfirmDialog } from './confirm-dialog'
import { useI18n } from './i18n'
import { useProfileService } from './services'
import { useSession } from './session'
import { useToast } from './toast'

/** The person's open sessions (one per device), closed one by one, all but this one, or all (16.11.1). */
export function useActiveSessions() {
  const profileService = useProfileService()
  const toast = useToast()
  const { translate } = useI18n()
  const { requestConfirmation } = useConfirmDialog()
  const { signOutEverywhere } = useSession()
  const { data: sessions, refresh: refreshSessions } = useAsyncData('own-sessions', () => loadPageData(async () => (await profileService.listSessions()).items), { default: () => [] })

  function describeSession(session: ActiveSession): string {
    if (!session.userAgent) return translate('settings.unknownDevice')
    const device = describeDevice(session.userAgent)
    return translate('settings.deviceOn', { browser: device.browser, os: device.system })
  }

  async function runSessionAction(action: () => Promise<unknown>, successKey: 'settings.othersClosed' | null): Promise<void> {
    try {
      await action()
      if (successKey) toast.showSuccess(translate(successKey))
    }
    catch (error) {
      toast.showError(readFailureMessage(error, translate('common.unknownError')))
    }
    await refreshSessions()
  }

  const revokeSession = (sessionId: string) => runSessionAction(() => profileService.revokeSession(sessionId), null)
  const revokeOtherSessions = () => runSessionAction(() => profileService.revokeOtherSessions(), 'settings.othersClosed')

  /** 16.11.1: every device, this one too (then this page signs out as usual) */
  async function revokeAllSessions(): Promise<void> {
    const isConfirmed = await requestConfirmation({
      title: translate('settings.closeAllTitle'), message: translate('settings.closeAllMessage'), confirmLabel: translate('settings.closeAllConfirm'), isDanger: true,
    })
    if (!isConfirmed) return
    try {
      await signOutEverywhere()
    }
    catch (error) {
      toast.showError(readFailureMessage(error, translate('common.unknownError')))
    }
  }

  return { sessions, describeSession, revokeSession, revokeOtherSessions, revokeAllSessions }
}
