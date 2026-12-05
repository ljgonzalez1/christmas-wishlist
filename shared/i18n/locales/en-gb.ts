import type { LocaleProfile } from '../locale-profile'
import { LETTER_SIZES, listNumericSizes } from './size-ranges'

export const EN_GB: LocaleProfile = {
  code: 'en_GB', language: 'en', country: 'GB', bcp47: 'en-GB', nativeName: 'English (United Kingdom)',
  decimalSeparator: '.', groupSeparator: ',', currencyPlacement: 'prefix',
  dateOrder: 'dmy', dateSeparator: '/', timeSeparator: ':', hour12: false,
  phoneCountryCode: '44', phoneExample: '+44 7700 900123', defaultCurrency: 'GBP',
  address: { fields: ['line1', 'line2', 'city', 'region', 'postalCode'], required: ['line1', 'city', 'postalCode'], postalCodePattern: /^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/i },
  // Waist in inches; UK shoe sizes
  sizes: { shirt: LETTER_SIZES, pants: listNumericSizes(28, 40, 2), shoes: listNumericSizes(3, 12, 0.5) },
}
