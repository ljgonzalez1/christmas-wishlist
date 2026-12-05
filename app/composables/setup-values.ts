import type { AccessSettings, DatabaseConnection, LocaleSettings, NetworkSettings, StorageBuckets, StorageConnection } from '#shared/contracts/infrastructure'
import { SETUP_FALLBACK_LOCALE } from '#shared/i18n/locale-codes'
import { negotiateLocale } from '#shared/i18n/locale-negotiation'
import { getLanguage } from '#shared/i18n/locale-profiles'
import type { SETUP_EDITABLE_KEYS } from '#shared/validation/infrastructure'
import type { MailSettingsValues } from './mail-settings-form'

/** Everything the setup collects, kept in this tab until each step (or the last one) saves it. */
export type EditableKey = typeof SETUP_EDITABLE_KEYS[number]

export interface SetupAdministratorValues {
  username: string
  password: string
  passwordConfirm: string
  givenNames: string
  familyNames: string
  email: string
}

export interface SetupValues {
  locale: LocaleSettings
  keys: Record<EditableKey, string>
  database: DatabaseConnection
  changeDatabasePassword: boolean
  newDatabasePassword: string
  admin: SetupAdministratorValues
  network: NetworkSettings
  storage: StorageConnection
  /** The assets one comes from .env and is shown read-only */
  buckets: StorageBuckets
  mail: MailSettingsValues
  access: AccessSettings
}

/** The administrator's device decides the first guess: its languages and its time zone (else en_GB and UTC). */
export function detectLocaleSettings(): LocaleSettings {
  const preferences = typeof navigator === 'undefined' ? [] : [...navigator.languages]
  const structureLocale = preferences.length ? negotiateLocale(preferences, SETUP_FALLBACK_LOCALE) : SETUP_FALLBACK_LOCALE
  const dateOptions = typeof Intl === 'undefined' ? null : Intl.DateTimeFormat().resolvedOptions()
  const timeZone = dateOptions?.timeZone || 'UTC'
  return { structureLocale, defaultLocale: structureLocale, defaultLanguage: getLanguage(structureLocale), timeZone }
}

export function createEmptySetupValues(): SetupValues {
  return {
    locale: { structureLocale: SETUP_FALLBACK_LOCALE, defaultLocale: SETUP_FALLBACK_LOCALE, defaultLanguage: 'en', timeZone: 'UTC' },
    keys: { JWT_SECRET: '', PASSWORD_PEPPER: '', SETTINGS_KEY: '' },
    database: { host: '', port: 5432, name: '', user: '', password: '', ssl: 'disable' },
    changeDatabasePassword: false,
    newDatabasePassword: '',
    admin: { username: '', password: '', passwordConfirm: '', givenNames: '', familyNames: '', email: '' },
    network: {
      frontendOrigins: [], apiEntries: [], cdnEntries: [], corsMode: 'auto', corsOrigins: [],
      trustedProxies: { frontend: [], api: [], cdn: [] }, cookieDomain: '', userPathTemplate: '/me/${USERNAME}/',
    },
    storage: { driver: 's3', endpoint: '', region: '', accessKey: '', secretKey: '', forcePathStyle: true, directory: '' },
    buckets: { assets: '', profiles: '', gifts: '', app: '' },
    mail: {
      transport: 'smtp', host: 'mail.smtp2go.com', port: 2525, security: 'starttls', user: '', password: '', apiKey: '', fromName: 'Lista Navideña',
      fromAddress: '', webViewEnabled: true, webViewBaseUrl: '',
    },
    access: {
      registrationMode: 'request', allowRelease: true, requireEmailCode: true, showClaimedSection: false, ownersSeeClaims: false,
      allowGiverReveal: false, sessionDays: 3,
    },
  }
}

/** A cryptographically random key in the format the server generates (64 hexadecimal characters). */
export function generateRandomKey(): string {
  const bytes = new Uint8Array(32)
  crypto.getRandomValues(bytes)
  return [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('')
}
