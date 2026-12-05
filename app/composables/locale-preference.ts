import { LANGUAGE_DEFAULT_LOCALES, type Language, type LocaleCode } from '#shared/i18n/locale-codes'
import { negotiateLocale } from '#shared/i18n/locale-negotiation'
import { getLanguage } from '#shared/i18n/locale-profiles'
import { useAdminAccountService, useProfileService } from './services'
import { useLocaleChosen, useLocaleCookie, useLocaleState } from './locale-state'
import { useSessionState } from './session-state'
import { useSiteSettings } from './site-settings'

/**
 * Changing the language and regional format. The choice is kept in a cookie (this browser) and, with a session
 * of one's own, in the profile (every device).
 */
export function useLocalePreference() {
  const locale = useLocaleState()
  const isChosen = useLocaleChosen()
  const cookie = useLocaleCookie()
  const settings = useSiteSettings()
  const session = useSessionState()
  const profileService = useProfileService()
  const adminAccountService = useAdminAccountService()

  function detectDeviceLocale(): LocaleCode {
    const preferences = import.meta.client ? [...(navigator.languages ?? [])] : []
    return negotiateLocale(preferences, settings.value.defaultLocale)
  }

  async function saveToProfile(code: LocaleCode | null): Promise<void> {
    const account = session.value.user
    if (!account || session.value.impersonator) return
    try {
      if (account.role === 'admin') await adminAccountService.updateOwnProfile({ locale: code })
      else await profileService.updateProfile({ locale: code })
      session.value = { ...session.value, user: { ...account, locale: code } }
    }
    catch {
      // The cookie already keeps the choice in this browser; the profile catches up on the next change
    }
  }

  /** A specific locale, or null to follow the device again. */
  async function chooseLocale(code: LocaleCode | null): Promise<void> {
    isChosen.value = code !== null
    cookie.value = code
    locale.value = code ?? detectDeviceLocale()
    await saveToProfile(code)
  }

  /** Keeps the regional format when it already belongs to that language. */
  async function chooseLanguage(language: Language): Promise<void> {
    await chooseLocale(getLanguage(locale.value) === language ? locale.value : LANGUAGE_DEFAULT_LOCALES[language])
  }

  return { locale, isChosen, chooseLocale, chooseLanguage }
}
