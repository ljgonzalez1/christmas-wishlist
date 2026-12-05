import type { LogCopyView } from '#shared/contracts/admin'
import { readFailureMessage } from '~/utils/failure-message'
import { useI18n } from './i18n'
import { useAdminSiteService } from './services'
import { useToast } from './toast'

export type LogOpening = 'view' | 'download'

/**
 * Opens a file of the log: the server copies it to the photo address under a random uuid and the browser goes
 * straight there (one request, no password dialog, no redirect). "View" uses a tab opened at the click itself (a tab
 * opened after waiting for the server would be blocked as a pop-up); "download" stays on this page.
 */
export function useLogCopies() {
  const siteService = useAdminSiteService()
  const toast = useToast()
  const { translate } = useI18n()
  const preparing = ref<string | null>(null)
  const copies = ref<Record<string, LogCopyView>>({})

  function openBlankTab(): Window | null {
    const tab = window.open('about:blank', '_blank')
    // The log page must not reach back into the admin's page
    if (tab) tab.opener = null
    return tab
  }

  async function openLogFile(name: string, opening: LogOpening): Promise<void> {
    if (preparing.value) return
    const tab = opening === 'view' ? openBlankTab() : null
    preparing.value = name
    try {
      const copy = await siteService.publishLogFile(name)
      copies.value = { ...copies.value, [name]: copy }
      // A blocked tab: the page shows the copy's link instead ("open again")
      if (opening === 'download') window.location.assign(copy.downloadUrl)
      else if (tab) tab.location.href = copy.url
    }
    catch (error) {
      tab?.close()
      toast.showError(readFailureMessage(error, translate('common.unknownError')))
    }
    finally {
      preparing.value = null
    }
  }

  return { preparing, copies, openLogFile }
}
