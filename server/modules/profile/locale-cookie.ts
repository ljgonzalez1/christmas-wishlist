import { TUNING } from '#shared/config/tuning'
import type { H3Event } from 'h3'
import type { LocaleCode } from '#shared/i18n/locale-codes'
import { isHttpsRequest } from '#server/core/http/client-info'
import { LOCALE_COOKIE } from '#server/core/i18n/request-locale'

const ONE_YEAR_SECONDS = TUNING.serverModulesProfileLocaleCookie.ONE_YEAR_SECONDS

/** The chosen language follows the browser too (pages render in it before the session is read). */
export function writeLocaleCookie(event: H3Event, locale: LocaleCode | null): void {
  if (!locale) {
    deleteCookie(event, LOCALE_COOKIE, { path: '/' })
    return
  }
  setCookie(event, LOCALE_COOKIE, locale, { path: '/', maxAge: ONE_YEAR_SECONDS, sameSite: 'lax', secure: isHttpsRequest(event) })
  event.context.locale = locale
}
