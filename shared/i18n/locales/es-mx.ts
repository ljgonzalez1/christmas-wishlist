import type { LocaleProfile } from '../locale-profile'
import { listNumericSizes } from './size-ranges'

export const ES_MX: LocaleProfile = {
  code: 'es_MX', language: 'es', country: 'MX', bcp47: 'es-MX', nativeName: 'Español (México)',
  decimalSeparator: '.', groupSeparator: ',', currencyPlacement: 'prefix',
  dateOrder: 'dmy', dateSeparator: '/', timeSeparator: ':', hour12: false,
  phoneCountryCode: '52', phoneExample: '+52 55 1234 5678', defaultCurrency: 'MXN',
  address: { fields: ['line1', 'line2', 'district', 'city', 'region', 'postalCode'], required: ['line1', 'district', 'city', 'region', 'postalCode'], postalCodePattern: /^\d{5}$/ },
  // Chica, Mediana, Grande, Extra grande; waist in inches; shoes in centimetres
  sizes: { shirt: ['CH', 'M', 'G', 'EG', 'EEG'], pants: listNumericSizes(28, 42, 2), shoes: listNumericSizes(22, 30, 0.5) },
}
