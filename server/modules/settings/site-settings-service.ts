import { TUNING } from '#shared/config/tuning'
import { normalizeAmountLimits, rescaleAmountLimits } from '#shared/domain/amount-limits'
import type { CurrencyCode } from '#shared/i18n/currencies'
import { SETUP_FALLBACK_LOCALE, type LocaleCode } from '#shared/i18n/locale-codes'
import { getDatabase, hasDatabase, type QueryRunner } from '#server/core/database/connection'
import { runWithDatabaseRetry } from '#server/core/database/retry'
import { describeError, logger } from '#server/core/logging/logger'
import { isMaintenanceActive, readMaintenanceEnd } from '#shared/domain/maintenance-timer'
import { readSetting, readSettingForUpdate, readStoredSettings, removeSetting, saveSetting } from './settings-repository'
import { describeBackupGate } from '../backups/backup-gate'
import { buildSiteSettings, CURRENCY_SETTING_KEY, SITE_SETTING_KEYS, type EditableSiteSettings, type SiteSettings } from './site-settings'

const CACHE_LIFETIME_MS = TUNING.serverModulesSettingsSiteSettingsService.CACHE_LIFETIME_MS

let cachedSettings: { readAt: number, settings: SiteSettings } | null = null
let lastKnownSettings: SiteSettings | null = null

let isEndingMaintenance = false

/**
 * Maintenance whose end has come is already off for everyone (buildSiteSettings); this also writes it down, once,
 * so the panel and the database say the same (16.4.1). Only that same end: a maintenance the admin started again
 * meanwhile (another end, or none) is left alone.
 */
async function recordMaintenanceEnded(expiredEnd: unknown): Promise<void> {
  if (isEndingMaintenance) return
  isEndingMaintenance = true
  try {
    const isEnded = await getDatabase().begin(async (transaction) => {
      if (await readSettingForUpdate(transaction, SITE_SETTING_KEYS.maintenanceUntil) !== expiredEnd) return false
      await saveSetting(transaction, SITE_SETTING_KEYS.maintenance, false)
      await removeSetting(transaction, SITE_SETTING_KEYS.maintenanceUntil)
      return true
    })
    clearSiteSettingsCache()
    if (isEnded) logger.info('maintenance ended by its timer: the site is open again', { end: String(expiredEnd) })
  }
  catch (error) {
    logger.warn('maintenance ended by its timer, not written down yet (tried again on the next cleanup round)', { error: describeError(error) })
  }
  finally {
    isEndingMaintenance = false
  }
}

/**
 * While a backup or a restore holds the database (16.7.0): the last settings read, closed for maintenance until the
 * gate's own end (the blue bar counts down to it). Nothing is read from the database meanwhile.
 */
function applyBackupGate(settings: SiteSettings, gate: { phase: 'backup' | 'restore', deadline: number }): SiteSettings {
  return { ...settings, maintenance: true, maintenanceUntil: new Date(gate.deadline).toISOString(), maintenanceReason: gate.phase }
}

/** Current site settings (cached for a few seconds); the built-in defaults while there is no database yet. */
export async function getSiteSettings(): Promise<SiteSettings> {
  const gate = describeBackupGate()
  if (gate) return applyBackupGate(cachedSettings?.settings ?? lastKnownSettings ?? buildSiteSettings(new Map()), gate)
  if (cachedSettings && Date.now() - cachedSettings.readAt < CACHE_LIFETIME_MS) return cachedSettings.settings
  if (!hasDatabase()) return buildSiteSettings(new Map())
  const stored = await runWithDatabaseRetry(() => readStoredSettings(getDatabase()), 'site settings')
  const settings = buildSiteSettings(stored)
  cachedSettings = { readAt: Date.now(), settings }
  lastKnownSettings = settings
  return settings
}

/**
 * 16.13.1: run by the cleanup round (every 10 minutes), so reading the settings never writes. A maintenance whose
 * end has come is already off for everyone in the meantime (buildSiteSettings applies its end).
 */
export async function closeExpiredMaintenance(): Promise<void> {
  if (!hasDatabase() || describeBackupGate()) return
  const stored = await readStoredSettings(getDatabase())
  const storedEnd = stored.get(SITE_SETTING_KEYS.maintenanceUntil)
  const isExpired = stored.get(SITE_SETTING_KEYS.maintenance) === true && !isMaintenanceActive(true, readMaintenanceEnd(storedEnd), Date.now())
  if (isExpired) await recordMaintenanceEnded(storedEnd)
}

/** Last settings read, for synchronous callers (built-in defaults before the first read). */
export function getLastKnownDefaultLocale(): LocaleCode {
  return lastKnownSettings?.defaultLocale ?? SETUP_FALLBACK_LOCALE
}

export function clearSiteSettingsCache(): void {
  cachedSettings = null
}

/**
 * Saves the given settings; a null value goes back to the built-in default. Turning maintenance on or off always
 * sets its end too (none unless given), so an old end never closes a new maintenance early.
 */
export async function updateSiteSettings(requested: Partial<EditableSiteSettings>): Promise<void> {
  const changes = requested.maintenance !== undefined && requested.maintenanceUntil === undefined ? { ...requested, maintenanceUntil: null } : { ...requested }
  if (changes.maintenance === false) changes.maintenanceUntil = null
  await getDatabase().begin(async (transaction) => {
    for (const [field, key] of Object.entries(SITE_SETTING_KEYS) as [keyof EditableSiteSettings, string][]) {
      const value = changes[field]
      if (value === undefined) continue
      if (value === null) await removeSetting(transaction, key)
      else await saveSetting(transaction, key, value)
    }
  })
  clearSiteSettingsCache()
}

/** Part of the currency change, inside its transaction. */
/** The new currency, with the amount limits converted by the same factor as every stored amount. */
export async function saveCurrencySetting(runner: QueryRunner, from: CurrencyCode, currency: CurrencyCode, factor: number): Promise<void> {
  const limits = normalizeAmountLimits(await readSetting(runner, SITE_SETTING_KEYS.amountLimits), from)
  await saveSetting(runner, SITE_SETTING_KEYS.amountLimits, rescaleAmountLimits(limits, factor))
  await saveSetting(runner, CURRENCY_SETTING_KEY, currency)
  clearSiteSettingsCache()
}
