import type { PublicSettings } from '#shared/contracts/settings'
import { DEFAULT_SESSION_DAYS, MAX_SESSION_DAYS, MIN_SESSION_DAYS, REGISTRATION_MODES, type RegistrationMode } from '#shared/contracts/infrastructure'
import { normalizeAmountLimits } from '#shared/domain/amount-limits'
import { normalizeConnectivity } from '#shared/domain/connectivity-settings'
import { normalizeGiftEditRules } from '#shared/domain/gift-edit-rules'
import { normalizeGiftFieldModes } from '#shared/domain/gift-fields'
import { normalizeGiftRequestModes } from '#shared/domain/gift-request-modes'
import { resolveMaintenance } from '#shared/domain/maintenance-timer'
import { QUANTITY_MODES, type QuantityMode } from '#shared/domain/gift-units'
import { ACCOUNT_FIELDS, DEFAULT_ACCOUNT_REQUIRED_FIELDS, normalizeRequiredFields } from '#shared/domain/required-fields'
import { isCurrencyCode } from '#shared/i18n/currencies'
import { LANGUAGES, SETUP_FALLBACK_LOCALE, isLanguage, isLocaleCode, type Language } from '#shared/i18n/locale-codes'
import { getLocaleProfile } from '#shared/i18n/locale-profiles'
import { readPhotoMinSide } from '#shared/media/photo-min-side'
import { isTimeZone } from '#shared/i18n/time-zone'
import { sanitizeText } from '#shared/text/sanitize-text'
import { findCanonicalOrigin, getSiteText } from '#server/core/config/site-links'
import { getSiteIdentity } from './site-identity-service'
import type { StoredSettings } from './settings-repository'

/** Site settings without the live values (health, deployment, setup state, network, push keys) added when they are published. */
export type SiteSettings = Omit<PublicSettings, 'system' | 'deploymentId' | 'setupPending' | 'network' | 'push'> & {
  /** Web push turned on by the admin (published as push.enabled, with the key browsers subscribe with) */
  pushEnabled: boolean
}

/** Settings the admin can change in the panel (the structure locale is fixed by the setup). */
export type EditableSiteSettings = Pick<SiteSettings,
  'registrationMode' | 'allowRelease' | 'eventDate' | 'announcement' | 'maintenance' | 'maintenanceMessage' | 'maintenanceUntil' | 'defaultLocale' | 'defaultLanguage'
  | 'timeZone' | 'allowGiverReveal' | 'giftFieldModes' | 'giftRequestModes' | 'giftEditRules' | 'accountRequiredFields' | 'ownersSeeClaims' | 'ownersSeeGivers'
  | 'showClaimedSection' | 'requireEmailCode' | 'sessionDays' | 'pushEnabled' | 'quantityMode' | 'amountLimits' | 'connectivity'
  | 'cardBranding' | 'cardCatalog' | 'installButton' | 'installNotice' | 'photoMinSide'>

/** Database key of every editable setting. */
export const SITE_SETTING_KEYS: Record<keyof EditableSiteSettings, string> = {
  registrationMode: 'registration_mode',
  allowRelease: 'allow_release',
  eventDate: 'event_date',
  announcement: 'announcement',
  maintenance: 'maintenance',
  maintenanceMessage: 'maintenance_message',
  maintenanceUntil: 'maintenance_until',
  defaultLocale: 'default_locale',
  defaultLanguage: 'default_language',
  timeZone: 'time_zone',
  allowGiverReveal: 'allow_giver_reveal',
  giftFieldModes: 'gift_field_modes',
  giftRequestModes: 'gift_request_modes',
  giftEditRules: 'gift_edit_rules',
  accountRequiredFields: 'account_required_fields',
  ownersSeeClaims: 'owners_see_claims',
  ownersSeeGivers: 'owners_see_givers',
  showClaimedSection: 'show_claimed_section',
  requireEmailCode: 'require_email_code',
  sessionDays: 'session_days',
  pushEnabled: 'push_enabled',
  quantityMode: 'quantity_mode',
  amountLimits: 'amount_limits',
  connectivity: 'connectivity',
  cardBranding: 'card_branding',
  cardCatalog: 'card_catalog',
  installButton: 'install_button',
  installNotice: 'install_notice',
  photoMinSide: 'photo_min_side',
}

/** Written once by the setup, never by the panel: profiles keep their sizes and address layout forever. */
export const STRUCTURE_LOCALE_KEY = 'structure_locale'

export const CURRENCY_SETTING_KEY = 'currency'

const EVENT_DATE_PATTERN = /^\d{2}-\d{2}$/
const DEFAULT_EVENT_DATE = '12-24'

function readMultilineText(value: unknown): string | null {
  return typeof value === 'string' ? sanitizeText(value, { multiline: true }) || null : null
}

function buildLanguageMap(pick: (language: Language) => string): Record<Language, string> {
  return Object.fromEntries(LANGUAGES.map(language => [language, pick(language)])) as Record<Language, string>
}

function readRegistrationMode(value: unknown): RegistrationMode {
  return (REGISTRATION_MODES as readonly unknown[]).includes(value) ? value as RegistrationMode : 'request'
}

function readQuantityMode(value: unknown): QuantityMode {
  return (QUANTITY_MODES as readonly unknown[]).includes(value) ? value as QuantityMode : 'available'
}

function readSessionDays(value: unknown): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= MIN_SESSION_DAYS && value <= MAX_SESSION_DAYS ? value : DEFAULT_SESSION_DAYS
}

/** Stored values win; anything missing or malformed falls back to a built-in default. Maintenance past its end is off. */
export function buildSiteSettings(stored: StoredSettings, now = Date.now()): SiteSettings {
  const read = (key: string): unknown => stored.get(key)
  const eventDate = read(SITE_SETTING_KEYS.eventDate)
  const structure = read(STRUCTURE_LOCALE_KEY)
  const structureLocale = isLocaleCode(structure) ? structure : SETUP_FALLBACK_LOCALE
  const locale = read(SITE_SETTING_KEYS.defaultLocale)
  const defaultLocale = isLocaleCode(locale) ? locale : structureLocale
  const language = read(SITE_SETTING_KEYS.defaultLanguage)
  const timeZone = read(SITE_SETTING_KEYS.timeZone)
  const storedCurrency = read(CURRENCY_SETTING_KEY)
  const currency = isCurrencyCode(storedCurrency) ? storedCurrency : getLocaleProfile(structureLocale).defaultCurrency
  return {
    registrationMode: readRegistrationMode(read(SITE_SETTING_KEYS.registrationMode)),
    allowRelease: read(SITE_SETTING_KEYS.allowRelease) !== false,
    eventDate: typeof eventDate === 'string' && EVENT_DATE_PATTERN.test(eventDate) ? eventDate : DEFAULT_EVENT_DATE,
    announcement: readMultilineText(read(SITE_SETTING_KEYS.announcement)),
    ...resolveMaintenance(read(SITE_SETTING_KEYS.maintenance), read(SITE_SETTING_KEYS.maintenanceUntil), now),
    maintenanceMessage: readMultilineText(read(SITE_SETTING_KEYS.maintenanceMessage)),
    maintenanceReason: null,
    defaultLocale,
    defaultLanguage: isLanguage(language) ? language : getLocaleProfile(defaultLocale).language,
    structureLocale,
    timeZone: isTimeZone(timeZone) ? timeZone : 'UTC',
    currency,
    allowGiverReveal: read(SITE_SETTING_KEYS.allowGiverReveal) === true,
    ownersSeeClaims: read(SITE_SETTING_KEYS.ownersSeeClaims) === true,
    ownersSeeGivers: read(SITE_SETTING_KEYS.ownersSeeGivers) === true,
    showClaimedSection: read(SITE_SETTING_KEYS.showClaimedSection) === true,
    requireEmailCode: read(SITE_SETTING_KEYS.requireEmailCode) !== false,
    sessionDays: readSessionDays(read(SITE_SETTING_KEYS.sessionDays)),
    // 16.9.0: on unless the admin turned it off (every member's devices start with push notifications)
    pushEnabled: read(SITE_SETTING_KEYS.pushEnabled) !== false,
    giftFieldModes: normalizeGiftFieldModes(read(SITE_SETTING_KEYS.giftFieldModes)),
    giftRequestModes: normalizeGiftRequestModes(read(SITE_SETTING_KEYS.giftRequestModes)),
    giftEditRules: normalizeGiftEditRules(read(SITE_SETTING_KEYS.giftEditRules)),
    quantityMode: readQuantityMode(read(SITE_SETTING_KEYS.quantityMode)),
    amountLimits: normalizeAmountLimits(read(SITE_SETTING_KEYS.amountLimits), currency),
    connectivity: normalizeConnectivity(read(SITE_SETTING_KEYS.connectivity)),
    cardBranding: read(SITE_SETTING_KEYS.cardBranding) !== false,
    cardCatalog: read(SITE_SETTING_KEYS.cardCatalog) !== false,
    installButton: read(SITE_SETTING_KEYS.installButton) !== false,
    installNotice: read(SITE_SETTING_KEYS.installNotice) !== false,
    // 16.10.2: 256 (the minimum before) until the admin moves the slider
    photoMinSide: readPhotoMinSide(read(SITE_SETTING_KEYS.photoMinSide)),
    accountRequiredFields: normalizeRequiredFields(read(SITE_SETTING_KEYS.accountRequiredFields), ACCOUNT_FIELDS, DEFAULT_ACCOUNT_REQUIRED_FIELDS),
    site: {
      name: buildLanguageMap(language => getSiteText(language).name),
      description: buildLanguageMap(language => getSiteText(language).description),
      indexable: getSiteIdentity().indexable,
      allowAi: getSiteIdentity().indexable && getSiteIdentity().allowAi,
      origin: findCanonicalOrigin(),
    },
  }
}
