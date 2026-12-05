import { TUNING } from '#shared/config/tuning'
import type { Ref } from 'vue'
import { DEFAULT_LOCALE, type LocaleCode } from '#shared/i18n/locale-codes'

export const LOCALE_COOKIE = 'ln-locale'
export const TIME_ZONE_COOKIE = 'ln-tz'
const ONE_YEAR_SECONDS = TUNING.appComposablesLocaleState.ONE_YEAR_SECONDS
const FALLBACK_TIME_ZONE = 'America/Santiago'

/** Active locale (dictionary + regional formats). */
export function useLocaleState(): Ref<LocaleCode> {
  return useState<LocaleCode>('ln-locale', () => DEFAULT_LOCALE)
}

/** Whether the person chose the locale (cookie or profile) instead of inheriting the device's. */
export function useLocaleChosen(): Ref<boolean> {
  return useState<boolean>('ln-locale-chosen', () => false)
}

/** IANA time zone used for dates (the device's as soon as it is known). */
export function useTimeZone(): Ref<string> {
  return useState<string>('ln-time-zone', () => FALLBACK_TIME_ZONE)
}

export function useLocaleCookie(): Ref<string | null | undefined> {
  return useCookie<string | null | undefined>(LOCALE_COOKIE, { maxAge: ONE_YEAR_SECONDS, sameSite: 'lax', path: '/' })
}

export function useTimeZoneCookie(): Ref<string | null | undefined> {
  return useCookie<string | null | undefined>(TIME_ZONE_COOKIE, { maxAge: ONE_YEAR_SECONDS, sameSite: 'lax', path: '/' })
}
