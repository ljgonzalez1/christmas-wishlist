import { TUNING } from '#shared/config/tuning'
import { loadPageData } from '~/utils/page-data'
import { readFailureMessage } from '~/utils/failure-message'
import { useI18n } from './i18n'
import { useAdminSiteService } from './services'
import { useToast } from './toast'

const REFRESH_INTERVAL_MS = TUNING.appComposablesSystemOverview.REFRESH_INTERVAL_MS

/** Admin → System, refreshed every 15 s while the tab is visible. */
export async function useSystemOverview() {
  const siteService = useAdminSiteService()
  const toast = useToast()
  const { translate } = useI18n()
  let refreshTimer: ReturnType<typeof setInterval> | undefined
  // Registered before the await: after it there is no current component (Vue warns and never runs them)
  onMounted(() => {
    refreshTimer = setInterval(() => {
      if (document.visibilityState === 'visible') void refreshSystemInfo()
    }, REFRESH_INTERVAL_MS)
  })
  onBeforeUnmount(() => clearInterval(refreshTimer))
  const { data: systemInfo, refresh: refreshSystemInfo } = await useAsyncData('admin-system', () => loadPageData(() => siteService.fetchSystemInfo()))

  async function dismissAlert(fingerprint: string): Promise<void> {
    try {
      await siteService.dismissSystemAlert(fingerprint)
      await refreshSystemInfo()
    }
    catch (error) {
      toast.showError(readFailureMessage(error, translate('common.unknownError')))
    }
  }

  return { systemInfo, dismissAlert }
}
