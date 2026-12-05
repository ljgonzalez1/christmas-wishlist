import { getDatabase } from '#server/core/database/connection'
import type { LocaleCode } from '#shared/i18n/locale-codes'
import { getFriendlyName } from '../accounts/account-names'
import { findAdministrator } from '../accounts/account-repository'
import type { Account } from '../accounts/account-types'
import { getLastKnownDefaultLocale } from '../settings/site-settings-service'
import type { MailRecipient } from './mail-content'

/** The account's own language, else the site's default. */
export function selectMailLocale(account: Pick<Account, 'locale'>): LocaleCode {
  return account.locale ?? getLastKnownDefaultLocale()
}

export function buildAccountRecipient(account: Account): MailRecipient {
  return { email: account.email, name: getFriendlyName(account), locale: selectMailLocale(account), accountId: account.id }
}

/** Someone who has no account yet (or an address being added). */
export function buildAddressRecipient(email: string, name: string | null, locale: LocaleCode, accountId: string | null = null): MailRecipient {
  return { email, name, locale, accountId }
}

export async function findAdminRecipient(): Promise<MailRecipient | null> {
  const admin = await findAdministrator(getDatabase())
  return admin ? buildAccountRecipient(admin) : null
}
