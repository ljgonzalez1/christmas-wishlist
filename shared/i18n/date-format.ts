import { getMonthName } from './calendar'
import type { LocaleCode } from './locale-codes'
import { getLocaleProfile } from './locale-profiles'
import { readWallClock, type WallClock } from './time-zone'

export type DateInput = string | Date | number | null | undefined

function parseDateInput(input: DateInput): Date | null {
  if (input === null || input === undefined) return null
  const date = input instanceof Date ? input : new Date(input)
  return Number.isNaN(date.getTime()) ? null : date
}

function formatTime(clock: WallClock, locale: LocaleCode): string {
  const profile = getLocaleProfile(locale)
  const minutes = String(clock.minutes).padStart(2, '0')
  if (!profile.hour12) return `${String(clock.hours).padStart(2, '0')}${profile.timeSeparator}${minutes}`
  const hours = clock.hours % 12 || 12
  const suffix = clock.hours < 12 ? 'AM' : 'PM'
  return `${hours}${profile.timeSeparator}${minutes} ${profile.language === 'en' ? suffix : suffix.toLowerCase()}`
}

/** "24 de diciembre" · "24 December" · "December 24" */
export function formatDayMonth(day: number, month: number, locale: LocaleCode): string {
  const profile = getLocaleProfile(locale)
  const monthName = getMonthName(month, locale)
  if (profile.language === 'es') return `${day} de ${monthName}`
  return profile.dateOrder === 'mdy' ? `${monthName} ${day}` : `${day} ${monthName}`
}

/** "24 de diciembre de 2026" · "December 24, 2026" · "24 décembre 2026". */
export function formatDateLong(input: DateInput, locale: LocaleCode, timeZone?: string | null): string {
  const date = parseDateInput(input)
  if (!date) return '—'
  const clock = readWallClock(date, timeZone)
  const profile = getLocaleProfile(locale)
  const dayMonth = formatDayMonth(clock.day, clock.month, locale)
  return profile.language === 'es' ? `${dayMonth} de ${clock.year}` : profile.dateOrder === 'mdy' ? `${dayMonth}, ${clock.year}` : `${dayMonth} ${clock.year}`
}

/** formatDateLong followed by the time (16.13.1: its own function instead of a `withTime` flag). */
export function formatDateTimeLong(input: DateInput, locale: LocaleCode, timeZone?: string | null): string {
  const date = parseDateInput(input)
  return date ? `${formatDateLong(date, locale, timeZone)}, ${formatTime(readWallClock(date, timeZone), locale)}` : '—'
}

/** "24-12-2026" (es_CL) · "12/24/2026" (en_US) · "24/12/2026" (es_ES). */
export function formatDateShort(input: DateInput, locale: LocaleCode, timeZone?: string | null): string {
  const date = parseDateInput(input)
  if (!date) return '—'
  const clock = readWallClock(date, timeZone)
  const profile = getLocaleProfile(locale)
  const day = String(clock.day).padStart(2, '0')
  const month = String(clock.month).padStart(2, '0')
  const ordered = { dmy: [day, month, clock.year], mdy: [month, day, clock.year], ymd: [clock.year, month, day] }[profile.dateOrder]
  return ordered.join(profile.dateSeparator)
}

/** formatDateShort followed by the time. */
export function formatDateTimeShort(input: DateInput, locale: LocaleCode, timeZone?: string | null): string {
  const date = parseDateInput(input)
  return date ? `${formatDateShort(date, locale, timeZone)} ${formatTime(readWallClock(date, timeZone), locale)}` : '—'
}

/** The calendar day of an instant in a zone as "2026-12-24" (value of a date input; identical in SSR and browser). */
export function formatIsoDate(instantMs: number, timeZone?: string | null): string {
  const clock = readWallClock(new Date(instantMs), timeZone)
  return `${clock.year}-${String(clock.month).padStart(2, '0')}-${String(clock.day).padStart(2, '0')}`
}
