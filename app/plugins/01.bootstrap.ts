import { decodeDisplayPreferences, normalizeDisplayPreferences } from '#shared/domain/display-preferences'
import { parseAcceptLanguage } from '#shared/i18n/locale-negotiation'
import { isTimeZone } from '#shared/i18n/time-zone'
import { useNow } from '~/composables/clock'
import { useDisplayPreferences, useDisplayPreferencesCookie } from '~/composables/display-preferences'
import { useLocaleChosen, useLocaleCookie, useLocaleState, useTimeZone, useTimeZoneCookie } from '~/composables/locale-state'
import { useSessionService, useSiteService } from '~/composables/services'
import { SIGNED_OUT_SESSION, useSessionState } from '~/composables/session-state'
import { useSiteSettings } from '~/composables/site-settings'
import { resolveInitialLocale } from '~/utils/initial-locale'

const LAST_RESORT_TIME_ZONE = 'UTC'

function selectTimeZone(cookieZone: string | null | undefined, siteZone: string): string {
  if (isTimeZone(cookieZone)) return cookieZone
  return isTimeZone(siteZone) ? siteZone : LAST_RESORT_TIME_ZONE
}

/**
 * Universal start-up, once per request on the server: site settings, session, locale, time zone, display
 * preferences and "now". The client hydrates the same state from the payload and never recomputes it while
 * hydrating, so server and client HTML match.
 */
export default defineNuxtPlugin({
  name: 'ln-bootstrap',
  parallel: false,
  async setup() {
    // Every composable before the first await: afterwards there is no Nuxt context on the server
    const siteService = useSiteService()
    const sessionService = useSessionService()
    const settings = useSiteSettings()
    const session = useSessionState()
    const localeCookie = useLocaleCookie()
    const locale = useLocaleState()
    const isLocaleChosen = useLocaleChosen()
    const displayCookie = useDisplayPreferencesCookie()
    const displayPreferences = useDisplayPreferences()
    const timeZoneCookie = useTimeZoneCookie()
    const timeZone = useTimeZone()
    const now = useNow()
    const acceptLanguage = import.meta.server ? useRequestHeaders(['accept-language'])['accept-language'] : undefined

    await callOnce('ln-bootstrap', async () => {
      const loadedSettings = await siteService.fetchSiteSettings().catch(() => null)
      if (loadedSettings) settings.value = loadedSettings
      // The session API is deliberately closed until setup finishes; this is a normal signed-out state.
      const loadedSession = settings.value.setupPending ? null : await sessionService.fetchSession().catch(() => null)
      session.value = loadedSession ?? { ...SIGNED_OUT_SESSION }

      const initialLocale = resolveInitialLocale({
        accountLocale: session.value.user?.locale,
        cookieLocale: localeCookie.value,
        devicePreferences: import.meta.server ? parseAcceptLanguage(acceptLanguage) : [...(navigator.languages ?? [])],
        siteDefault: settings.value.defaultLocale,
      })
      locale.value = initialLocale.locale
      isLocaleChosen.value = initialLocale.isChosen
      displayPreferences.value = decodeDisplayPreferences(displayCookie.value)
        ?? normalizeDisplayPreferences(session.value.user?.displayPreferences ?? null)
      timeZone.value = selectTimeZone(timeZoneCookie.value, settings.value.timeZone)
      now.value = Date.now()
    })
  },
})
