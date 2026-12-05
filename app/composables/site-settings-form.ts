import type { PublicSettings } from '#shared/contracts/settings'
import type { AccountField, RequiredFields } from '#shared/domain/required-fields'
import type { ConnectivitySettings } from '#shared/domain/connectivity-settings'
import type { GiftEditRules } from '#shared/domain/gift-edit-rules'
import type { GiftFieldModes } from '#shared/domain/gift-fields'
import type { GiftRequestModes } from '#shared/domain/gift-request-modes'
import type { RegistrationMode } from '#shared/contracts/infrastructure'
import { DEFAULT_LOCALE, type Language, type LocaleCode } from '#shared/i18n/locale-codes'
import { siteSettingsSchema } from '#shared/validation/admin-site'
import { convertToInstant, convertToLocalInput } from '~/utils/local-datetime'
import { computeChanges, hasChanges } from '~/utils/object-diff'
import { useSchemaForm } from './schema-form'
import { useI18n } from './i18n'
import { useAdminSiteService } from './services'
import { useSiteSettings } from './site-settings'
import { useToast } from './toast'

export interface SiteSettingsValues {
  registrationMode: RegistrationMode
  allowRelease: boolean
  sessionDays: number
  requireEmailCode: boolean
  ownersSeeClaims: boolean
  ownersSeeGivers: boolean
  showClaimedSection: boolean
  allowGiverReveal: boolean
  maintenance: boolean
  maintenanceMessage: string
  /** When maintenance ends by itself, as the browser's local "YYYY-MM-DDTHH:mm" ('' = when the admin turns it off) */
  maintenanceUntil: string
  eventDay: number
  eventMonth: number
  announcement: string
  /** null never comes from the selector (no "automatic" option here) but keeps its v-model type */
  defaultLocale: LocaleCode | null
  defaultLanguage: Language
  timeZone: string
  giftFieldModes: GiftFieldModes
  /** 16.14.0: the questions of the step-by-step request */
  giftRequestModes: GiftRequestModes
  giftEditRules: GiftEditRules
  accountRequiredFields: RequiredFields<AccountField>
  pushEnabled: boolean
  quantityAvailable: boolean
  /** Minor units; empty (null) is sent as 0 for the starting maximums */
  amountMaximum: number | null
  moneyDefaultMax: number | null
  giftcardDefaultMax: number | null
  connectivity: ConnectivityValues
  cardBranding: boolean
  cardCatalog: boolean
  installButton: boolean
  installNotice: boolean
  /** 16.10.2: the smallest gift photo, both sides (one of the slider's stops) */
  photoMinSide: number
}

/** The connectivity settings as the form shows them (the slow threshold in seconds). */
export type ConnectivityValues = Omit<ConnectivitySettings, 'slowMs'> & { slowSeconds: number }

/** Sent whole even when only part changed: the server validates each of them as one value. */
const WHOLE_SETTINGS = ['giftFieldModes', 'giftRequestModes', 'giftEditRules', 'accountRequiredFields', 'amountLimits', 'connectivity'] as const
const MS_PER_SECOND = 1000

const DEFAULT_EVENT = { month: 12, day: 24 }
const padTwoDigits = (value: number): string => String(value).padStart(2, '0')

function readSiteSettingsValues(settings: PublicSettings): SiteSettingsValues {
  const [month, day] = settings.eventDate.split('-').map(Number)
  return {
    registrationMode: settings.registrationMode, allowRelease: settings.allowRelease, sessionDays: settings.sessionDays,
    allowGiverReveal: settings.allowGiverReveal, maintenance: settings.maintenance, requireEmailCode: settings.requireEmailCode,
    ownersSeeClaims: settings.ownersSeeClaims, ownersSeeGivers: settings.ownersSeeGivers, showClaimedSection: settings.showClaimedSection,
    maintenanceMessage: settings.maintenanceMessage ?? '', maintenanceUntil: convertToLocalInput(settings.maintenanceUntil), eventMonth: month || DEFAULT_EVENT.month, eventDay: day || DEFAULT_EVENT.day,
    announcement: settings.announcement ?? '', defaultLocale: settings.defaultLocale, defaultLanguage: settings.defaultLanguage, timeZone: settings.timeZone,
    giftFieldModes: structuredClone(toRaw(settings.giftFieldModes)), giftRequestModes: { ...settings.giftRequestModes }, giftEditRules: structuredClone(toRaw(settings.giftEditRules)), accountRequiredFields: { ...settings.accountRequiredFields },
    pushEnabled: settings.push.enabled, quantityAvailable: settings.quantityMode === 'available',
    amountMaximum: settings.amountLimits.maximum, moneyDefaultMax: settings.amountLimits.moneyDefaultMax || null,
    giftcardDefaultMax: settings.amountLimits.giftcardDefaultMax || null,
    connectivity: { ...readConnectivityValues(settings.connectivity) },
    cardBranding: settings.cardBranding, cardCatalog: settings.cardCatalog, installButton: settings.installButton, installNotice: settings.installNotice,
    photoMinSide: settings.photoMinSide,
  }
}

function readConnectivityValues({ slowMs, ...rest }: ConnectivitySettings): ConnectivityValues {
  return { ...rest, slowSeconds: slowMs / MS_PER_SECOND }
}

function buildSettingsRequest(values: SiteSettingsValues): Record<string, unknown> {
  const { eventDay, eventMonth, quantityAvailable, amountMaximum, moneyDefaultMax, giftcardDefaultMax, connectivity, ...rest } = values
  const { slowSeconds, ...timings } = connectivity
  return {
    ...rest, maintenanceUntil: values.maintenance ? convertToInstant(values.maintenanceUntil) : null, defaultLocale: values.defaultLocale ?? DEFAULT_LOCALE, timeZone: values.timeZone.trim(), eventDate: `${padTwoDigits(eventMonth)}-${padTwoDigits(eventDay)}`,
    quantityMode: quantityAvailable ? 'available' : 'off',
    amountLimits: { maximum: amountMaximum ?? 0, moneyDefaultMax: moneyDefaultMax ?? 0, giftcardDefaultMax: giftcardDefaultMax ?? 0 },
    connectivity: { ...timings, slowMs: Math.round(slowSeconds * MS_PER_SECOND) },
  }
}

/** Only what changed, with each structured setting whole. */
function listSettingChanges(saved: Record<string, unknown>, request: Record<string, unknown>): Record<string, unknown> {
  const changes = computeChanges(saved, request)
  for (const key of WHOLE_SETTINGS) if (key in changes) changes[key] = request[key]
  return changes
}

/**
 * General settings: registration, giver reveal, maintenance, gift date, announcement, default format, time zone, the
 * fields of each kind of gift (and when they may still change) and of new accounts, quantities, amount limits and connectivity. Only what changed is
 * sent (PATCH). 16.10.1: the page shows them in small groups, so it also says whether anything is waiting to be saved
 * (wherever it is) and can put every value back as saved.
 */
export function useSiteSettingsForm() {
  const siteService = useAdminSiteService()
  const settings = useSiteSettings()
  const toast = useToast()
  const { translate } = useI18n()
  const { errors, isSaving, submitValidated } = useSchemaForm()
  const values = reactive<SiteSettingsValues>(readSiteSettingsValues(settings.value))
  // Maintenance may end by its timer while the page is open: the form follows (it would otherwise close the site again)
  watch(() => [settings.value.maintenance, settings.value.maintenanceUntil] as const, ([isOn, until]) => {
    values.maintenance = isOn
    values.maintenanceUntil = convertToLocalInput(until)
  })

  /** The settings (as the server names them) changed here and not saved yet */
  const unsavedSettings = computed(() => Object.keys(listSettingChanges(buildSettingsRequest(readSiteSettingsValues(settings.value)), buildSettingsRequest(values))))
  const hasUnsavedChanges = computed(() => unsavedSettings.value.length > 0)

  function discardChanges(): void {
    Object.assign(values, readSiteSettingsValues(settings.value))
    errors.clearErrors()
  }

  const saveSiteSettings = (): Promise<void> => submitValidated(siteSettingsSchema, buildSettingsRequest(values), async (request) => {
    const changes = listSettingChanges(buildSettingsRequest(readSiteSettingsValues(settings.value)), request)
    if (hasChanges(changes)) settings.value = await siteService.updateSiteSettings(changes)
    toast.showSuccess(translate('common.savedOk'))
  })

  return { values, errors, isSaving, unsavedSettings, hasUnsavedChanges, saveSiteSettings, discardChanges }
}
