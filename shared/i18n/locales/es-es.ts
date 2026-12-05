import type { LocaleProfile } from '../locale-profile'
import { LETTER_SIZES, listNumericSizes } from './size-ranges'

export const ES_ES: LocaleProfile = {
  code: 'es_ES', language: 'es', country: 'ES', bcp47: 'es-ES', nativeName: 'Español (España)',
  decimalSeparator: ',', groupSeparator: '.', currencyPlacement: 'suffix',
  dateOrder: 'dmy', dateSeparator: '/', timeSeparator: ':', hour12: false,
  phoneCountryCode: '34', phoneExample: '+34 612 34 56 78', defaultCurrency: 'EUR',
  address: { fields: ['line1', 'line2', 'postalCode', 'city', 'region'], required: ['line1', 'postalCode', 'city', 'region'], postalCodePattern: /^(0[1-9]|[1-4]\d|5[0-2])\d{3}$/ },
  sizes: { shirt: LETTER_SIZES, pants: listNumericSizes(34, 50, 2), shoes: listNumericSizes(35, 47, 1) },
}
