import type { H3Event } from 'h3'
import { DEFAULT_LOCALE, isLocaleCode, LOCALE_CODES, SETUP_FALLBACK_LOCALE, type LocaleCode } from '#shared/i18n/locale-codes'
import { negotiateLocale, parseAcceptLanguage } from '#shared/i18n/locale-negotiation'

/** The site's default locale: the admin's setting once known, the setup's fallback until then. */
let siteDefaultLocaleProvider: (() => LocaleCode) | null = null

export function registerSiteDefaultLocale(provider: () => LocaleCode): void {
  siteDefaultLocaleProvider = provider
}

function readSiteDefaultLocale(): LocaleCode {
  return siteDefaultLocaleProvider?.() ?? SETUP_FALLBACK_LOCALE
}

export const LOCALE_COOKIE = 'ln-locale'

declare module 'h3' {
  interface H3EventContext {
    /** Resolved once per request */
    locale?: LocaleCode
    /** Preferred locale of the signed-in account (set by the session resolver) */
    accountLocale?: LocaleCode | null
  }
}

const LANGUAGE_PATTERN = /^[a-z]{2}(?:[-_][A-Za-z]{2})?$/

/** ?lang=es-MX / en_US / en → a supported locale, or null. */
function readQueryLocale(event: H3Event): LocaleCode | null {
  const raw = getQuery(event).lang
  if (typeof raw !== 'string' || !LANGUAGE_PATTERN.test(raw)) return null
  const code = raw.replace('-', '_')
  if (isLocaleCode(code)) return code
  const language = raw.slice(0, 2).toLowerCase()
  const siteDefault = readSiteDefaultLocale()
  if (siteDefault.startsWith(language)) return siteDefault
  return LOCALE_CODES.some(locale => locale.startsWith(language)) ? negotiateLocale([raw], DEFAULT_LOCALE) : null
}

function readCookieOrHeaderLocale(event: H3Event): LocaleCode {
  const cookie = getCookie(event, LOCALE_COOKIE)
  if (isLocaleCode(cookie)) return cookie
  return negotiateLocale(parseAcceptLanguage(getRequestHeader(event, 'accept-language')), readSiteDefaultLocale())
}

/** Locale of the request: ?lang= → account preference → cookie → Accept-Language → site default. */
export function resolveRequestLocale(event: H3Event | undefined): LocaleCode {
  if (!event) return readSiteDefaultLocale()
  event.context.locale ??= readQueryLocale(event) ?? (isLocaleCode(event.context.accountLocale) ? event.context.accountLocale : readCookieOrHeaderLocale(event))
  return event.context.locale
}
