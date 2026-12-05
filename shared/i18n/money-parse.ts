import { CURRENCY_DEFINITIONS, type CurrencyCode, MONEY_MAX_MINOR } from './currencies'
import type { LocaleCode } from './locale-codes'
import { getLocaleProfile } from './locale-profiles'

interface AmountParts {
  integerDigits: string
  fractionDigits: string
}

/** The last "," or "." followed by up to `exponent` digits is the decimal mark (ambiguous "1.234" = thousands). */
function splitAmount(cleaned: string, exponent: number, decimalSeparator: string): AmountParts | null {
  const match = /^(.*)[.,](\d+)$/.exec(cleaned)
  if (!match) return { integerDigits: cleaned, fractionDigits: '' }
  const fraction = match[2]!
  const separator = cleaned[cleaned.length - fraction.length - 1]
  const looksDecimal = fraction.length <= Math.max(exponent, 2) && (separator === decimalSeparator || fraction.length !== 3)
  if (!looksDecimal) return { integerDigits: cleaned, fractionDigits: '' }
  if (exponent === 0) return null
  return { integerDigits: match[1]!, fractionDigits: fraction }
}

function parseNumericAmount(input: number, exponent: number): number | null {
  if (!Number.isFinite(input) || input < 0) return null
  if (exponent === 0 && !Number.isInteger(input)) return null
  const minorUnits = Math.round(input * 10 ** exponent)
  return minorUnits <= MONEY_MAX_MINOR ? minorUnits : null
}

/** What the person typed, in minor units; null when it is not a valid amount. */
export function parseMoney(input: unknown, currency: CurrencyCode, locale: LocaleCode): number | null {
  const { exponent } = CURRENCY_DEFINITIONS[currency]
  if (typeof input === 'number') return parseNumericAmount(input, exponent)
  if (typeof input !== 'string') return null
  const cleaned = input.replace(/[\s$€£A-Za-z]/g, '').replace(new RegExp(`[${String.fromCharCode(0xA0, 0x202F)}]`, 'g'), '')
  if (!cleaned || !/^[\d.,]+$/.test(cleaned)) return null
  const parts = splitAmount(cleaned, exponent, getLocaleProfile(locale).decimalSeparator)
  if (!parts || parts.fractionDigits.length > exponent) return null
  const digits = parts.integerDigits.replace(/[.,]/g, '')
  if (!/^\d{1,13}$/.test(digits)) return null
  const fraction = parts.fractionDigits ? Number.parseInt(parts.fractionDigits.padEnd(exponent, '0'), 10) : 0
  const minorUnits = Number.parseInt(digits, 10) * 10 ** exponent + fraction
  return Number.isSafeInteger(minorUnits) && minorUnits <= MONEY_MAX_MINOR ? minorUnits : null
}

/** Converts an amount between currencies with a rate (target units per one source unit). */
export function convertMinorUnits(minorUnits: number, from: CurrencyCode, to: CurrencyCode, rate: number): number {
  const majorUnits = minorUnits / 10 ** CURRENCY_DEFINITIONS[from].exponent
  const converted = Math.round(majorUnits * rate * 10 ** CURRENCY_DEFINITIONS[to].exponent)
  return Math.min(MONEY_MAX_MINOR, Math.max(0, converted))
}
