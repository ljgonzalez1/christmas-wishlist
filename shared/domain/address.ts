import { TUNING } from '../config/tuning'
import { createDeferredMessage } from '../i18n/deferred-messages'
import { isCountryCode, type CountryCode, type LocaleCode } from '../i18n/locale-codes'
import type { AddressField, AddressFormat } from '../i18n/locale-profile'
import { LOCALE_PROFILES } from '../i18n/locale-profiles'
import { sanitizeText } from '../text/sanitize-text'

export interface Address {
  country: CountryCode
  line1: string | null
  line2: string | null
  district: string | null
  city: string | null
  region: string | null
  postalCode: string | null
}

export type AddressErrors = Partial<Record<AddressField | 'country', string>>

/** Result of checking an address: the clean address (null = none given) and deferred error messages. */
export interface AddressValidation {
  address: Address | null
  errors: AddressErrors
}

export const ADDRESS_FIELDS: readonly AddressField[] = ['line1', 'line2', 'district', 'city', 'region', 'postalCode']
const FIELD_MAX_LENGTH = TUNING.sharedDomainAddress.FIELD_MAX_LENGTH

/** The locale whose address conventions a country follows. */
export const COUNTRY_LOCALES: Record<CountryCode, LocaleCode> = {
  CL: 'es_CL', ES: 'es_ES', MX: 'es_MX', US: 'en_US', GB: 'en_GB',
}

export function getAddressFormat(country: CountryCode): AddressFormat {
  return LOCALE_PROFILES[COUNTRY_LOCALES[country]].address
}

function readField(source: Record<string, unknown>, field: AddressField): string {
  const value = source[field]
  return typeof value === 'string' ? sanitizeText(value).slice(0, FIELD_MAX_LENGTH + 1) : ''
}

function collectFields(source: Record<string, unknown>, country: CountryCode, errors: AddressErrors): Address {
  const format = getAddressFormat(country)
  const address: Address = { country, line1: null, line2: null, district: null, city: null, region: null, postalCode: null }
  for (const field of ADDRESS_FIELDS) {
    const value = readField(source, field)
    if (!value || !format.fields.includes(field)) continue
    if (value.length > FIELD_MAX_LENGTH) errors[field] = createDeferredMessage('validation.tooLong', { max: FIELD_MAX_LENGTH })
    const uppercasePostalCode = field === 'postalCode' && country === 'GB'
    address[field] = uppercasePostalCode ? value.toUpperCase() : value
  }
  return address
}

function hasAnyField(address: Address): boolean {
  return ADDRESS_FIELDS.some(field => address[field] !== null)
}

function checkRequiredFields(address: Address, errors: AddressErrors): void {
  const format = getAddressFormat(address.country)
  for (const field of format.required) {
    if (!address[field]) errors[field] = createDeferredMessage('validation.required')
  }
  if (address.postalCode && format.postalCodePattern && !format.postalCodePattern.test(address.postalCode)) {
    errors.postalCode = createDeferredMessage('validation.postal')
  }
}

/** Cleans and validates an address for its country (fields the country does not use are dropped). */
export function validateAddress(input: unknown): AddressValidation {
  if (input === null || input === undefined) return { address: null, errors: {} }
  if (typeof input !== 'object') return { address: null, errors: { country: createDeferredMessage('validation.invalid') } }
  const source = input as Record<string, unknown>
  if (!isCountryCode(source.country)) return { address: null, errors: { country: createDeferredMessage('validation.countryMismatch') } }
  const errors: AddressErrors = {}
  const address = collectFields(source, source.country, errors)
  if (!hasAnyField(address)) return { address: null, errors }
  checkRequiredFields(address, errors)
  return { address, errors }
}

/** "Street 1, Apt 2, District, City, Region, Postcode, Country" (empty parts skipped; the country name is translated by the caller). */
export function formatAddressInline(address: Address, countryName: string): string {
  return [address.line1, address.line2, address.district, address.city, address.region, address.postalCode, countryName]
    .filter(Boolean).join(', ')
}
