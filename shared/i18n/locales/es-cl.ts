import type { LocaleProfile } from '../locale-profile'
import { LETTER_SIZES, listNumericSizes } from './size-ranges'

export const ES_CL: LocaleProfile = {
  code: 'es_CL', language: 'es', country: 'CL', bcp47: 'es-CL', nativeName: 'Español (Chile)',
  // Space as thousands separator (project requirement)
  decimalSeparator: ',', groupSeparator: ' ', currencyPlacement: 'prefix',
  dateOrder: 'dmy', dateSeparator: '-', timeSeparator: ':', hour12: false,
  phoneCountryCode: '56', phoneExample: '+56 9 1234 5678', defaultCurrency: 'CLP',
  address: { fields: ['line1', 'line2', 'district', 'region', 'postalCode'], required: ['line1', 'district', 'region'], postalCodePattern: /^\d{7}$/ },
  sizes: { shirt: LETTER_SIZES, pants: listNumericSizes(36, 52, 2), shoes: listNumericSizes(34, 46, 1) },
}
