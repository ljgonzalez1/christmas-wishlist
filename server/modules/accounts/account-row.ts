import { validateAddress, type Address } from '#shared/domain/address'
import { normalizeDisplayPreferences, type DisplayPreferences } from '#shared/domain/display-preferences'
import { isLocaleCode } from '#shared/i18n/locale-codes'
import type { Account } from './account-types'

/** A row of the account_details view: JSON columns arrive untyped and are validated when read. */
export interface AccountRow extends Omit<Account, 'address' | 'locale' | 'displayPreferences'> {
  address: unknown
  locale: string | null
  displayPreferences: unknown
}

function readAddress(stored: unknown): Address | null {
  if (stored === null) return null
  const { address, errors } = validateAddress(stored)
  return address && Object.keys(errors).length === 0 ? address : null
}

function readDisplayPreferences(stored: unknown): DisplayPreferences | null {
  return stored === null ? null : normalizeDisplayPreferences(stored)
}

/** Re-validates what the database returned, so nothing malformed ever reaches a response. */
export function convertRowToAccount(row: AccountRow): Account {
  return {
    ...row,
    address: readAddress(row.address),
    locale: isLocaleCode(row.locale) ? row.locale : null,
    displayPreferences: readDisplayPreferences(row.displayPreferences),
  }
}
