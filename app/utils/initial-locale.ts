import { isLocaleCode, type LocaleCode } from '#shared/i18n/locale-codes'
import { negotiateLocale } from '#shared/i18n/locale-negotiation'

export interface LocaleSources {
  accountLocale: string | null | undefined
  cookieLocale: string | null | undefined
  /** Accept-Language on the server, navigator.languages in the browser */
  devicePreferences: readonly string[]
  siteDefault: LocaleCode
}

export interface InitialLocale {
  locale: LocaleCode
  /** false when inherited from the device (it follows the device again on the next visit) */
  isChosen: boolean
}

/** Profile preference → this browser's choice → the device's languages → the site default. */
export function resolveInitialLocale(sources: LocaleSources): InitialLocale {
  if (isLocaleCode(sources.accountLocale)) return { locale: sources.accountLocale, isChosen: true }
  if (isLocaleCode(sources.cookieLocale)) return { locale: sources.cookieLocale, isChosen: true }
  return { locale: negotiateLocale(sources.devicePreferences, sources.siteDefault), isChosen: false }
}
