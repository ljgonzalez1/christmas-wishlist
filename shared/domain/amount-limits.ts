import { CURRENCY_DEFINITIONS, MONEY_MAX_MINOR, type CurrencyCode } from '../i18n/currencies'

/**
 * Amount rules the admin sets (integers in minor units of the site's currency). The maximum applies to the price of an
 * item and to the range of money and gift cards whenever one is set or changed; an amount saved under a higher
 * maximum stays valid while it is not touched.
 */
export interface AmountLimits {
  /** Highest price or amount of any gift */
  maximum: number
  /** Value the maximum of a new money gift starts with (0 = empty: the member types it) */
  moneyDefaultMax: number
  /** Same for a new gift card */
  giftcardDefaultMax: number
}

/** 100 000 000 CLP by default; roughly the same in the other currencies (whole units). */
const DEFAULT_MAXIMUM_UNITS: Record<CurrencyCode, number> = { CLP: 100_000_000, USD: 100_000, EUR: 100_000, MXN: 2_000_000, GBP: 80_000 }

export function buildDefaultAmountLimits(currency: CurrencyCode): AmountLimits {
  const maximum = Math.min(MONEY_MAX_MINOR, DEFAULT_MAXIMUM_UNITS[currency] * 10 ** CURRENCY_DEFINITIONS[currency].exponent)
  return { maximum, moneyDefaultMax: 0, giftcardDefaultMax: 0 }
}

function readWholeAmount(value: unknown, fallback: number, ceiling: number): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= ceiling ? value : fallback
}

/** Stored or received limits made valid: the defaults never exceed the maximum, which is at least 1. */
export function normalizeAmountLimits(raw: unknown, currency: CurrencyCode): AmountLimits {
  const source = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof AmountLimits, unknown>>
  const defaults = buildDefaultAmountLimits(currency)
  const maximum = Math.max(1, readWholeAmount(source.maximum, defaults.maximum, MONEY_MAX_MINOR))
  return {
    maximum,
    moneyDefaultMax: readWholeAmount(source.moneyDefaultMax, 0, maximum),
    giftcardDefaultMax: readWholeAmount(source.giftcardDefaultMax, 0, maximum),
  }
}

/** A new or changed amount must respect the maximum; the one already saved is accepted as it is. */
export function isAmountAllowed(next: number | null, saved: number | null, maximum: number): boolean {
  return next === null || next === saved || next <= maximum
}

/** The limits after a currency change (every amount is converted with the same factor). */
export function rescaleAmountLimits(limits: AmountLimits, factor: number): AmountLimits {
  const convert = (amount: number): number => Math.min(MONEY_MAX_MINOR, Math.round(amount * factor))
  const maximum = Math.max(1, convert(limits.maximum))
  return { maximum, moneyDefaultMax: Math.min(maximum, convert(limits.moneyDefaultMax)), giftcardDefaultMax: Math.min(maximum, convert(limits.giftcardDefaultMax)) }
}
