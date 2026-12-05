import type { Language, LocaleCode } from './locale-codes'
import { getLanguage } from './locale-profiles'

export const MONTH_NAMES: Record<Language, readonly string[]> = {
  es: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
}

/** Month name (1–12) in the locale's language; '' when out of range. */
export function getMonthName(month: number, locale: LocaleCode): string {
  return MONTH_NAMES[getLanguage(locale)][month - 1] ?? ''
}
