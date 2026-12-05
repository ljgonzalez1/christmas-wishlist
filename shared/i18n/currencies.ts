import { TUNING } from '../config/tuning'
/** Currencies the site can use. Amounts are stored as integers in the currency's minor unit. */
export const CURRENCY_CODES = ['CLP', 'USD', 'EUR', 'MXN', 'GBP'] as const
export type CurrencyCode = typeof CURRENCY_CODES[number]

export interface CurrencyDefinition {
  code: CurrencyCode
  /** Decimal places of the minor unit (CLP: 0, USD: 2) */
  exponent: number
  /** Symbol used where the currency is the locale's own */
  localSymbol: string
  /** Unambiguous symbol used everywhere else */
  internationalSymbol: string
}

export const CURRENCY_DEFINITIONS: Record<CurrencyCode, CurrencyDefinition> = {
  CLP: { code: 'CLP', exponent: 0, localSymbol: '$', internationalSymbol: 'CLP $' },
  USD: { code: 'USD', exponent: 2, localSymbol: '$', internationalSymbol: 'US$' },
  EUR: { code: 'EUR', exponent: 2, localSymbol: '€', internationalSymbol: '€' },
  MXN: { code: 'MXN', exponent: 2, localSymbol: '$', internationalSymbol: 'MX$' },
  GBP: { code: 'GBP', exponent: 2, localSymbol: '£', internationalSymbol: '£' },
}

/** Largest storable amount in minor units (≈ 10 billion units with 2 decimals). */
export const MONEY_MAX_MINOR = TUNING.sharedI18nCurrencies.MONEY_MAX_MINOR

export function isCurrencyCode(value: unknown): value is CurrencyCode {
  return typeof value === 'string' && (CURRENCY_CODES as readonly string[]).includes(value)
}
