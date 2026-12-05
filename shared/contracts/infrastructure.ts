import type { LocaleCode, Language } from '../i18n/locale-codes'

/** open = anyone joins at once; request = the admin approves each account; admin = only the admin creates accounts. */
export const REGISTRATION_MODES = ['open', 'request', 'admin'] as const
export type RegistrationMode = typeof REGISTRATION_MODES[number]

export const DATABASE_SSL_MODES = ['disable', 'require', 'verify-full'] as const
export type DatabaseSslMode = typeof DATABASE_SSL_MODES[number]

/** PostgreSQL (the only database supported): one database through one account. */
export interface DatabaseConnection {
  host: string
  port: number
  name: string
  user: string
  password: string
  ssl: DatabaseSslMode
}

export const STORAGE_DRIVERS = ['s3', 'local'] as const
export type StorageDriver = typeof STORAGE_DRIVERS[number]

/**
 * The file storage: one S3-compatible server (the bundled one, AWS, R2…) or a local folder, holding FOUR buckets
 * (folders for the local driver). The connection comes from .env (it must work before the setup: the system's
 * assets live there); the bucket names are fixed by .env (assets) and the setup (the other three).
 */
export interface StorageConnection {
  driver: StorageDriver
  endpoint: string
  region: string
  accessKey: string
  secretKey: string
  /** https://endpoint/bucket/key instead of https://bucket.endpoint/key (most self-hosted servers need it) */
  forcePathStyle: boolean
  /** Only for the local driver: one folder per bucket inside it */
  directory: string
}

/**
 * assets: the system's non-critical files (icons, animations, e-mail and social pictures, default pictures), copied
 *   from the build on every start; profiles: account photos; gifts: gift photos and the drawn money and gift card
 *   pictures; app: everything else (e-mail web copies, copies of the log).
 */
export const BUCKET_ROLES = ['assets', 'profiles', 'gifts', 'app'] as const
export type BucketRole = typeof BUCKET_ROLES[number]
/** Bucket names, which are also their path on the file addresses (<file entry>/<bucket>/<key>) */
export type StorageBuckets = Record<BucketRole, string>

export const CORS_MODES = ['auto', 'custom', 'any'] as const
export type CorsMode = typeof CORS_MODES[number]

/** Where requests arrive: the pages, the API or the photos (each can have its own hosts, path and proxies). */
export const SURFACES = ['frontend', 'api', 'cdn'] as const
export type Surface = typeof SURFACES[number]

/**
 * Addresses, paths, CORS and proxies. Hosts are "https://host[:port]", "https://*.domain", an address range
 * "http://10.0.18.0/24[:port]" or "*" (anything); API and file entries add a path ("https://api.x/v17") or are a
 * path alone ("/v17": on every page host). See shared/network/endpoints.
 */
export interface NetworkSettings {
  /** The pages, always at "/" of these hosts (only the host is chosen) */
  frontendOrigins: string[]
  /** The API, IN PRIORITY ORDER: browsers use the first that answers, then the next */
  apiEntries: string[]
  /** The files of the four buckets: <entry>/<bucket>/<key>, the entry picked at random (the same for the same file) */
  cdnEntries: string[]
  corsMode: CorsMode
  /** Used when corsMode is "custom": origins, "https://*.domain" or address ranges such as 172.16.0.0/12 */
  corsOrigins: string[]
  /** Reverse proxies in front of each surface: addresses, ranges or the words loopback, private, docker */
  trustedProxies: Record<Surface, string[]>
  /** Shares the session between sibling hosts (".example.com"); empty = only the host that set it */
  cookieDomain: string
  /** The member's own pages, e.g. "/me/${USERNAME}/" → /me/ana/settings; "/" = no prefix */
  userPathTemplate: string
}

export const MIN_SESSION_DAYS = 1
export const MAX_SESSION_DAYS = 60
export const DEFAULT_SESSION_DAYS = 3

/** Who may join and what members may do; all editable later. */
export interface AccessSettings {
  registrationMode: RegistrationMode
  /** A claim (reservation, share or money pledge) can be taken back; off = the release buttons disappear */
  allowRelease: boolean
  requireEmailCode: boolean
  showClaimedSection: boolean
  ownersSeeClaims: boolean
  allowGiverReveal: boolean
  sessionDays: number
}

/** Regional data fixed once at setup (sizes, measures, address layout, phone) and the editable defaults. */
export interface LocaleSettings {
  structureLocale: LocaleCode
  defaultLocale: LocaleCode
  defaultLanguage: Language
  timeZone: string
}

/** Names of the generated keys kept in the keys volume. */
export const KEY_NAMES = ['JWT_SECRET', 'PASSWORD_PEPPER', 'SETTINGS_KEY', 'POSTGRES_PASSWORD', 'STORAGE_ACCESS_KEY', 'STORAGE_SECRET_KEY'] as const
export type KeyName = typeof KEY_NAMES[number]

/** A key as the setup shows it: its value and whether .env overrides the file. */
export interface KeyEntry {
  name: KeyName
  value: string
  isFromEnvironment: boolean
}

/** Whether the setup is still to do (anyone may ask; nothing else is said without the setup code). */
export interface SetupState {
  isPending: boolean
  hasDatabase: boolean
}

/** What the setup offers once the code is accepted: the Docker defaults, or what an earlier visit already saved. */
export interface SetupDefaults {
  /** The origin the browser used, offered as the first frontend address */
  requestOrigin: string
  defaults: {
    database: DatabaseConnection
    storage: StorageConnection
    /** .env's names; the assets one is fixed (its files are already there), the other three can be renamed */
    buckets: StorageBuckets
    network: NetworkSettings
    access: AccessSettings
  }
}

/** The answer of the setup's last step: where the administrator, now signed in, goes. */
export interface SetupCompleted {
  redirect: string
}

export interface ConnectionCheck {
  isWorking: boolean
  /** e.g. "PostgreSQL 17.2" or the bucket name */
  detail: string
  problem: string | null
}

/** What the admin's infrastructure page edits (secrets are never sent back: empty = keep the saved one). */
/** The site's own keys as the panel shows them: never the value, only where it comes from and a fingerprint. */
export const ROTATABLE_KEYS = ['JWT_SECRET', 'SETTINGS_KEY'] as const
export type RotatableKey = typeof ROTATABLE_KEYS[number]

export function isRotatableKey(name: string): name is RotatableKey {
  return (ROTATABLE_KEYS as readonly string[]).includes(name)
}

export interface PanelKeyEntry {
  name: 'JWT_SECRET' | 'PASSWORD_PEPPER' | 'SETTINGS_KEY'
  /** First 12 hexadecimal characters of its SHA-256: enough to compare with the keys volume, useless to an attacker */
  fingerprint: string
  isFromEnvironment: boolean
  canRotate: boolean
}

export interface KeyRotated {
  name: RotatableKey
  /** Signing key changed: every session ended, this one included */
  isSignedOut: boolean
}

export interface InfrastructureView {
  network: NetworkSettings
  storage: StorageConnection
  /** Fixed at the setup's end (read-only) */
  buckets: StorageBuckets
  hasStorageSecret: boolean
  database: DatabaseConnection
  identity: SiteIdentityView
  structureLocale: LocaleCode
  keysDirectory: string
}

export interface SiteIdentityView {
  name: Record<Language, string>
  description: Record<Language, string>
  indexable: boolean
  blockBots: boolean
  /** 16.11.1 */
  allowAi: boolean
}
