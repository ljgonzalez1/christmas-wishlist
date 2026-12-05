import { mergeLiveSettings } from '~/utils/live-settings'
import { useSiteService } from './services'
import { useSiteSettings } from './site-settings'

/** Reads the public settings again and keeps the live ones; offline or failing, the last known values stay. */
export function useLiveSettingsRefresh(): () => Promise<void> {
  const settings = useSiteSettings()
  const siteService = useSiteService()
  let pending: Promise<void> | null = null
  return () => {
    pending ??= siteService.fetchSiteSettings()
      .then((latest) => {
        settings.value = mergeLiveSettings(settings.value, latest)
      })
      .catch(() => {})
      .finally(() => {
        pending = null
      })
    return pending
  }
}
