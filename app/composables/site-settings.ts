import type { Ref } from 'vue'
import type { PublicSettings } from '#shared/contracts/settings'
import { buildDefaultAmountLimits } from '#shared/domain/amount-limits'
import { DEFAULT_CONNECTIVITY } from '#shared/domain/connectivity-settings'
import { DEFAULT_GIFT_EDIT_RULES } from '#shared/domain/gift-edit-rules'
import { DEFAULT_GIFT_FIELD_MODES } from '#shared/domain/gift-fields'
import { DEFAULT_GIFT_REQUEST_MODES } from '#shared/domain/gift-request-modes'
import { DEFAULT_ACCOUNT_REQUIRED_FIELDS } from '#shared/domain/required-fields'
import { DEFAULT_PHOTO_MIN_SIDE } from '#shared/media/photo-min-side'
import { createLocalizedText, SETUP_FALLBACK_LOCALE } from '#shared/i18n/locale-codes'
import { DEFAULT_USER_PATH_TEMPLATE } from '#shared/network/paths'

/** Used until the API answers (and kept when it cannot be reached). */
export const FALLBACK_SETTINGS: PublicSettings = {
  setupPending: false,
  registrationMode: 'request',
  allowRelease: true,
  sessionDays: 3,
  eventDate: '12-24',
  announcement: null,
  maintenance: false,
  maintenanceMessage: null,
  maintenanceUntil: null,
  maintenanceReason: null,
  defaultLocale: SETUP_FALLBACK_LOCALE,
  defaultLanguage: 'en',
  structureLocale: SETUP_FALLBACK_LOCALE,
  timeZone: 'UTC',
  currency: 'GBP',
  allowGiverReveal: false,
  ownersSeeClaims: false,
  showClaimedSection: false,
  ownersSeeGivers: false,
  requireEmailCode: true,
  giftFieldModes: structuredClone(DEFAULT_GIFT_FIELD_MODES),
  giftRequestModes: { ...DEFAULT_GIFT_REQUEST_MODES },
  giftEditRules: structuredClone(DEFAULT_GIFT_EDIT_RULES),
  quantityMode: 'available',
  amountLimits: buildDefaultAmountLimits('GBP'),
  connectivity: { ...DEFAULT_CONNECTIVITY },
  cardBranding: true,
  cardCatalog: true,
  installButton: true,
  installNotice: true,
  photoMinSide: DEFAULT_PHOTO_MIN_SIDE,
  accountRequiredFields: { ...DEFAULT_ACCOUNT_REQUIRED_FIELDS },
  site: {
    name: { es: 'Lista Navideña', en: 'Christmas List' },
    description: createLocalizedText(''),
    indexable: false,
    allowAi: false,
    origin: '',
  },
  // Only if the server could not answer at all: no API address is known then (nothing is guessed)
  network: {
    apiEntries: [], cdnEntries: ['/'], buckets: { assets: 'assets', profiles: 'profiles', gifts: 'gifts', app: 'app' },
    userPathTemplate: DEFAULT_USER_PATH_TEMPLATE, reservedSegments: [], cookieDomain: '',
  },
  system: { state: 'ok', reason: null },
  push: { enabled: false, publicKey: '' },
  deploymentId: '',
}

/** Public site settings, resolved on the server and hydrated from the payload. */
export function useSiteSettings(): Ref<PublicSettings> {
  return useState<PublicSettings>('ln-settings', () => structuredClone(FALLBACK_SETTINGS))
}
