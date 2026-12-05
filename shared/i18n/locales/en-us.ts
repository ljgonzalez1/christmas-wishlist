import type { LocaleProfile } from '../locale-profile'
import { LETTER_SIZES, listNumericSizes } from './size-ranges'

export const EN_US: LocaleProfile = {
  code: 'en_US', language: 'en', country: 'US', bcp47: 'en-US', nativeName: 'English (United States)',
  decimalSeparator: '.', groupSeparator: ',', currencyPlacement: 'prefix',
  dateOrder: 'mdy', dateSeparator: '/', timeSeparator: ':', hour12: true,
  phoneCountryCode: '1', phoneExample: '+1 (555) 123-4567', defaultCurrency: 'USD',
  address: { fields: ['line1', 'line2', 'city', 'region', 'postalCode'], required: ['line1', 'city', 'region', 'postalCode'], postalCodePattern: /^\d{5}(-\d{4})?$/ },
  // Waist in inches; US shoe sizes
  sizes: { shirt: LETTER_SIZES, pants: listNumericSizes(28, 42, 2), shoes: listNumericSizes(5, 14, 0.5) },
}
