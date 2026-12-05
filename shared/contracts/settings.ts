import type { AmountLimits } from '../domain/amount-limits'
import type { ConnectivitySettings } from '../domain/connectivity-settings'
import type { GiftEditRules } from '../domain/gift-edit-rules'
import type { GiftFieldModes } from '../domain/gift-fields'
import type { GiftRequestModes } from '../domain/gift-request-modes'
import type { QuantityMode } from '../domain/gift-units'
import type { AccountField, RequiredFields } from '../domain/required-fields'
import type { CurrencyCode } from '../i18n/currencies'
import type { Language, LocaleCode, LocalizedText } from '../i18n/locale-codes'
import type { SystemHealth } from './common'
import type { RegistrationMode, StorageBuckets } from './infrastructure'

export interface SiteIdentity {
  name: LocalizedText
  description: LocalizedText
  indexable: boolean
  /** 16.11.1: AI crawlers may read the public pages (only with indexable) */
  allowAi: boolean
  /** Canonical origin (the first frontend address): absolute links in link previews */
  origin: string
}

/** How the browser reaches the API and builds the member's own paths. */
export interface ClientNetwork {
  /** The API, in priority order ("https://api.example.com/v17", "/v17" on this page's host); internal ones included */
  apiEntries: string[]
  /** Where the buckets are served: <entry>/<bucket>/<key> */
  cdnEntries: string[]
  buckets: StorageBuckets
  /** Template of the member's own pages ("/me/${USERNAME}/"; "/" = none) */
  userPathTemplate: string
  /** First path segments nobody may be called (the site's own pages and files, the API's and the buckets' paths) */
  reservedSegments: string[]
  /** The session domain (".example.com", "" = each host its own): which API hosts carry this page's session */
  cookieDomain: string
}

/** Web push: on only when the admin turned it on; then signed-in devices are asked for permission once. */
export interface PushAvailability {
  enabled: boolean
  /** VAPID application server key (base64url, uncompressed P-256 point) for PushManager.subscribe; '' when off */
  publicKey: string
}

/** Settings everybody may read (also without a session). */
export interface PublicSettings {
  /** The first-run setup is not finished: every page leads to it */
  setupPending: boolean
  registrationMode: RegistrationMode
  /** Claims can be taken back (release buttons shown) */
  allowRelease: boolean
  /** How long a session with "keep me signed in" lasts (days, 1–60) */
  sessionDays: number
  /** MM-DD of the gift-giving date */
  eventDate: string
  announcement: string | null
  maintenance: boolean
  maintenanceMessage: string | null
  /** When maintenance ends by itself (ISO 8601), while it is on; null = until the admin turns it off (16.4.1) */
  maintenanceUntil: string | null
  /** Why the site is closed when it is the system, not the admin, that closed it: a backup or a restore (16.7.0) */
  maintenanceReason: 'backup' | 'restore' | null
  defaultLocale: LocaleCode
  defaultLanguage: Language
  /** Fixed at setup: clothing sizes, measures, address layout and phone format of every profile */
  structureLocale: LocaleCode
  /** Default IANA zone for dates and the Christmas countdown */
  timeZone: string
  currency: CurrencyCode
  /** Whoever claimed a gift may reveal themselves to its owner (opt-in, off by default) */
  allowGiverReveal: boolean
  /** Owners see WHICH of their gifts are already claimed (off by default: nobody knows what they will get) */
  ownersSeeClaims: boolean
  /** Owners see WHO claimed each gift (off by default) */
  ownersSeeGivers: boolean
  /** Members also see gifts that someone else already claimed (off by default: only free gifts and their own claims) */
  showClaimedSection: boolean
  /** Sign-up proves the e-mail address with a code */
  requireEmailCode: boolean
  /** Per kind of gift: which fields are hidden, optional or required (set by the admin) */
  giftFieldModes: GiftFieldModes
  /** 16.14.0: the questions of the step-by-step request that are not fields of one kind (second shop, packs…) */
  giftRequestModes: GiftRequestModes
  /** Per kind of gift: when its owner may still change each field (always, while nobody reserved it, never once saved) */
  giftEditRules: GiftEditRules
  /** Items may have several units ("x2"); off = new items have one and existing counts stay as they are */
  quantityMode: QuantityMode
  /** Highest amount of any gift and the starting maximum of money and gift cards */
  amountLimits: AmountLimits
  /** Retries, timings and thresholds of the connection notices */
  connectivity: ConnectivitySettings
  /**
   * Gift cards with a company link are drawn by the server in that company's colors, with its logo and name (read from
   * its site in the background). Off: every gift card has the generic picture.
   */
  cardBranding: boolean
  /**
   * Gift cards of the companies in the bundled catalog take their name, style and colors from it (only the logo is
   * read, once per company). Off: their sites are read like any other.
   */
  cardCatalog: boolean
  /** "Install the app" entries in the menus and the profile (when the browser can install it) */
  installButton: boolean
  /** The floating notice suggesting to install the app (once, then again 30 days after it is dismissed) */
  installNotice: boolean
  /** 16.10.2: the smallest gift photo accepted, both sides (32–8192 px, slider stops; larger photos are kept at 4096) */
  photoMinSide: number
  /** Fields a new account must have besides names, username and password (set by the admin) */
  accountRequiredFields: RequiredFields<AccountField>
  site: SiteIdentity
  network: ClientNetwork
  /** Live health ("the system is unstable, please come back later") */
  system: SystemHealth
  push: PushAvailability
  /** When it changes, caches and sessions are discarded */
  deploymentId: string
}
