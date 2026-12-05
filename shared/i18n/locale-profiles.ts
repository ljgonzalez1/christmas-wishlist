import { DEFAULT_LOCALE, isLocaleCode, type Language, type LocaleCode } from './locale-codes'
import type { LocaleProfile } from './locale-profile'
import { ES_CL } from './locales/es-cl'
import { ES_ES } from './locales/es-es'
import { ES_MX } from './locales/es-mx'
import { EN_US } from './locales/en-us'
import { EN_GB } from './locales/en-gb'

/** Regional conventions of every locale (one file per locale in `locales/`). */
export const LOCALE_PROFILES: Record<LocaleCode, LocaleProfile> = {
  es_CL: ES_CL, es_ES: ES_ES, es_MX: ES_MX, en_US: EN_US, en_GB: EN_GB,
}

/** Conventions of a locale (the default locale's for unknown values). */
export function getLocaleProfile(code: LocaleCode | string | null | undefined): LocaleProfile {
  return LOCALE_PROFILES[isLocaleCode(code) ? code : DEFAULT_LOCALE]
}

export function getLanguage(code: LocaleCode): Language {
  return LOCALE_PROFILES[code].language
}
