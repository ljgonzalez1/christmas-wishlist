/**
 * Supported locales (UI language + regional conventions). The first one is the default.
 *
 * Adding a locale (see docs/LOCALES.md): append its code here, then TypeScript points at every place to complete:
 * its profile in `locale-profiles.ts` and its regional dictionary in `dictionaries.ts` (and, for a new language,
 * the language below, its base dictionary and its month names).
 */
export const LOCALE_CODES = ['es_CL', 'es_ES', 'es_MX', 'en_US', 'en_GB'] as const
export type LocaleCode = typeof LOCALE_CODES[number]
export const DEFAULT_LOCALE: LocaleCode = 'es_CL'
/** The setup's choice when the administrator's device names no supported locale. */
export const SETUP_FALLBACK_LOCALE: LocaleCode = 'en_GB'

export const LANGUAGES = ['es', 'en'] as const
export type Language = typeof LANGUAGES[number]

/** The regional format used when only a language is known or chosen ("es-PE" → es_CL). */
export const LANGUAGE_DEFAULT_LOCALES: Record<Language, LocaleCode> = { es: 'es_CL', en: 'en_GB' }

/** A text written once per language (site name, category names…). */
export type LocalizedText = Record<Language, string>

export const COUNTRY_CODES = ['CL', 'ES', 'MX', 'US', 'GB'] as const
export type CountryCode = typeof COUNTRY_CODES[number]

export function isLocaleCode(value: unknown): value is LocaleCode {
  return typeof value === 'string' && (LOCALE_CODES as readonly string[]).includes(value)
}

export function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && (LANGUAGES as readonly string[]).includes(value)
}

export function isCountryCode(value: unknown): value is CountryCode {
  return typeof value === 'string' && (COUNTRY_CODES as readonly string[]).includes(value)
}

/** The same text in every language (e.g. a fallback when only one translation exists). */
export function createLocalizedText(text: string): LocalizedText {
  return Object.fromEntries(LANGUAGES.map(language => [language, text])) as LocalizedText
}
