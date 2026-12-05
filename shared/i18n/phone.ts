import type { LocaleCode } from './locale-codes'
import { getLocaleProfile } from './locale-profiles'

const E164_PATTERN = /^\+[1-9]\d{7,14}$/

/** E.164 number ("+56912345678"), adding the locale's country code when missing; null when invalid. */
export function normalizePhone(input: unknown, locale: LocaleCode): string | null {
  if (typeof input !== 'string' || !input.trim() || /[^\d\s+().\-/]/.test(input)) return null
  const compact = input.trim().replace(/[\s().\-/]/g, '').replace(/^00/, '+')
  const international = compact.startsWith('+') ? compact : `+${getLocaleProfile(locale).phoneCountryCode}${compact.replace(/^0+/, '')}`
  return E164_PATTERN.test(international) ? international : null
}

const SPECIAL_FORMATS: { pattern: RegExp, replacement: string }[] = [
  { pattern: /^\+569(\d{4})(\d{4})$/, replacement: '+56 9 $1 $2' },
  { pattern: /^\+549(\d{2})(\d{4})(\d{4})$/, replacement: '+54 9 $1 $2 $3' },
  { pattern: /^\+33(\d)(\d{2})(\d{2})(\d{2})(\d{2})$/, replacement: '+33 $1 $2 $3 $4 $5' },
  { pattern: /^\+1(\d{3})(\d{3})(\d{4})$/, replacement: '+1 ($1) $2-$3' },
]

/** Readable form of an E.164 number ("+56 9 1234 5678"); '' when invalid. */
export function formatPhone(e164: string | null | undefined): string {
  if (!e164 || !E164_PATTERN.test(e164)) return ''
  const special = SPECIAL_FORMATS.find(format => format.pattern.test(e164))
  if (special) return e164.replace(special.pattern, special.replacement)
  const prefixLength = e164.startsWith('+7') ? 2 : 3
  const rest = e164.slice(prefixLength).replace(/(\d{3,4})(?=\d{3,4}$)|(\d{3})(?=\d)/g, '$1$2 ')
  return `${e164.slice(0, prefixLength)} ${rest.trim()}`
}
