import type { CountryCode, Language, LocaleCode } from './locale-codes'
import type { CurrencyCode } from './currencies'

export type AddressField = 'line1' | 'line2' | 'district' | 'city' | 'region' | 'postalCode'

export interface AddressFormat {
  /** Fields in display order */
  fields: AddressField[]
  required: AddressField[]
  postalCodePattern: RegExp | null
}

/** Where the currency symbol goes: "$1.234" (prefix), "$ 1.234" (spaced prefix) or "1.234 €" (suffix). */
export type CurrencyPlacement = 'prefix' | 'spacedPrefix' | 'suffix'
export type DateOrder = 'dmy' | 'mdy' | 'ymd'

/** Typical clothing sizes of the country, offered as suggestions (the fields stay free text). */
export interface SizeSuggestions {
  shirt: string[]
  pants: string[]
  shoes: string[]
}

/** Regional conventions of a locale. No Intl/ICU dependency: Alpine ships English-only ICU. */
export interface LocaleProfile {
  code: LocaleCode
  language: Language
  country: CountryCode
  bcp47: string
  /** Native name, for the language selector */
  nativeName: string
  decimalSeparator: string
  groupSeparator: string
  currencyPlacement: CurrencyPlacement
  dateOrder: DateOrder
  dateSeparator: string
  timeSeparator: string
  hour12: boolean
  phoneCountryCode: string
  phoneExample: string
  defaultCurrency: CurrencyCode
  address: AddressFormat
  sizes: SizeSuggestions
}
