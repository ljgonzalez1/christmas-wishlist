import { CURRENCY_DEFINITIONS, type CurrencyCode } from './currencies'
import type { LocaleCode } from './locale-codes'
import { getLocaleProfile } from './locale-profiles'

function groupThousands(integerDigits: string, separator: string): string {
  return integerDigits.replace(/\B(?=(\d{3})+(?!\d))/g, separator)
}

/** Amount without symbol, with the locale's separators (for inputs). */
export function formatAmount(minorUnits: number | null | undefined, currency: CurrencyCode, locale: LocaleCode): string {
  if (minorUnits === null || minorUnits === undefined || !Number.isFinite(minorUnits)) return ''
  const { exponent } = CURRENCY_DEFINITIONS[currency]
  const profile = getLocaleProfile(locale)
  const absolute = Math.abs(Math.round(minorUnits))
  const factor = 10 ** exponent
  const integerPart = groupThousands(String(Math.floor(absolute / factor)), profile.groupSeparator)
  const fractionPart = exponent > 0 ? profile.decimalSeparator + String(absolute % factor).padStart(exponent, '0') : ''
  return `${minorUnits < 0 ? '-' : ''}${integerPart}${fractionPart}`
}

/** Amount with symbol: "$12 345" (CLP, es_CL), "12.345,50 €" (EUR, es_ES). */
export function formatMoney(minorUnits: number | null | undefined, currency: CurrencyCode, locale: LocaleCode): string {
  if (minorUnits === null || minorUnits === undefined || !Number.isFinite(minorUnits)) return '—'
  const definition = CURRENCY_DEFINITIONS[currency]
  const profile = getLocaleProfile(locale)
  // The sign goes before the symbol: "-$5 000", not "$-5 000"
  const sign = minorUnits < 0 && Math.round(minorUnits) !== 0 ? '-' : ''
  const amount = formatAmount(Math.abs(minorUnits), currency, locale)
  const symbol = profile.defaultCurrency === currency ? definition.localSymbol : definition.internationalSymbol
  if (profile.currencyPlacement === 'suffix') return `${sign}${amount} ${symbol}`
  const spaced = profile.currencyPlacement === 'spacedPrefix' || /[A-Z]$/.test(symbol)
  return sign + (spaced ? `${symbol} ${amount}` : `${symbol}${amount}`)
}
