import { TUNING } from '#shared/config/tuning'
import { getAppConfig } from '#server/core/config/app-config'
import { assertBootstrapReadable, isSetupComplete, upgradeBootstrapFile } from '#server/core/config/bootstrap-file'
import { findCanonicalOrigin } from '#server/core/config/site-links'
import { ensureKeys, readKey } from '#server/core/config/keys-store'
import { getDatabase, hasDatabase } from '#server/core/database/connection'
import { registerDeployment } from '#server/core/deployment/deployment-registration'
import { openLogFile } from '#server/core/logging/log-file'
import { captureConsoleOutput, describeError, logger, setLogLevel } from '#server/core/logging/logger'
import { findStartupNetworkProblems } from '../infrastructure/network-checks'
import { loadNetworkSettings } from '../infrastructure/network-settings-service'
import { getMailSettings } from '../mail/mail-settings-service'
import { findSmtpConnectionProblem } from '../mail/mail-transport'
import { loadBuiltInDictionary } from '../passwords/built-in-dictionary'
import { getPasswordPolicy } from '../passwords/password-policy-service'
import { loadSiteIdentity } from '../settings/site-identity-service'
import { getSiteSettings } from '../settings/site-settings-service'
import { syncSiteAssetsToBucket } from '../site-assets/asset-sync'
import { loadSiteAssets } from '../site-assets/site-asset-service'
import { isLegacyCopyPending, prepareFileStore } from '../storage/file-store'
import { openPublicBuckets } from '../storage/public-buckets'
import { copyLegacyFiles } from '../storage/legacy-storage-upgrade'
import { makePendingVariants } from '../images/image-variants'
import { loadPhotoPreviews } from '../images/photo-previews'
import { loadOwnerIds } from '../images/owner-ids'
import { startRepeatingTask } from '#server/core/async/repeating-task'
import { readEnvBuckets } from '../storage/storage-config'
import { startStorageWatch } from '../system/storage-watch'
import { pingDatabase } from '../system/system-repository'
import { applyAdministratorReset } from './administrator-service'
import { runMigrations } from './migration-runner'

/**
 * Process start-up: logging → keys → the system's files into the assets bucket (in the background: the app serves
 * them from memory meanwhile) → (setup pending: stop here, the setup page is all that answers) → database (waits for
 * it) → migrations → settings in memory → admin reset → deployment ID → storage (every bucket) → mail check →
 * disk-usage watch. API and file requests wait for it. Missing services are retried.
 */
const RETRY_DELAY_MS = TUNING.serverModulesBootstrapStartup.RETRY_DELAY_MS

export type StartupOutcome = 'ready' | 'setup'

async function startLogging(): Promise<void> {
  const config = getAppConfig()
  setLogLevel(config.LOG_LEVEL)
  captureConsoleOutput()
  await openLogFile({ directory: config.LOG_DIR, maxMegabytes: config.LOG_FILE_MAX_MB, chunkMegabytes: config.LOG_CHUNK_MB, archives: config.LOG_ARCHIVES })
}

async function waitForService(serviceName: string, check: () => Promise<void>, attempts = 90): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      await check()
      return
    }
    catch (error) {
      if (attempt >= attempts) throw error
      if (attempt % 5 === 1) logger.info('waiting for a service', { service: serviceName, attempt, error: describeError(error) })
      await new Promise(resolve => setTimeout(resolve, RETRY_DELAY_MS))
    }
  }
}

async function checkMail(): Promise<void> {
  const problem = await findSmtpConnectionProblem(await getMailSettings())
  if (problem) logger.warn('the mail server does not answer; check Administration → Mail', { problem })
}

function announceSetup(): void {
  logger.warn(`FIRST-RUN SETUP: open the site in a browser and enter the setup code ${readKey('SETUP_CODE')} (also in the keys volume, file SETUP_CODE)`)
}

/** What runs once the setup is complete (at start-up, or right after the setup's last step). */
export async function startSiteServices(): Promise<void> {
  await applyAdministratorReset()
  if ((await getPasswordPolicy()).dictionaries) await loadBuiltInDictionary().catch(() => null)
  await registerDeployment()
  // 16.11.2: the photos' tiny previews, for every address written from now on
  await loadPhotoPreviews()
  await loadOwnerIds()
  await waitForService('storage', prepareFileStore, 30)
  // 16.12.0: the public buckets' files go straight from the storage to the browser (through the container's proxy)
  await openPublicBuckets()
  startLegacyCopy()
  startVariantJob()
  await loadSiteAssets()
  await checkMail()
  startStorageWatch()
  const settings = await getSiteSettings()
  logger.info('ready', { url: findCanonicalOrigin(), locale: settings.defaultLocale, currency: settings.currency, timeZone: settings.timeZone })
}

const LEGACY_COPY_EVERY_MS = 60 * 60_000
let legacyCopyTimer: NodeJS.Timeout | null = null

/** Upgrade from 16: the old bucket's files are copied into the four buckets in the background (hourly until done). */
function startLegacyCopy(): void {
  if (!isLegacyCopyPending() || legacyCopyTimer) return
  legacyCopyTimer = startRepeatingTask('copy the files of 16', LEGACY_COPY_EVERY_MS, async () => {
    await prepareFileStore()
    await copyLegacyFiles()
    if (!isLegacyCopyPending() && legacyCopyTimer) {
      clearInterval(legacyCopyTimer)
      legacyCopyTimer = null
    }
  })
}

const VARIANT_ROUND_MS = 60_000
let variantTimer: NodeJS.Timeout | null = null

/**
 * The smaller copies of every photo that has none yet (all the photos of a site upgraded from 16, then any whose
 * copies failed at upload): a few at a time, every minute, so the site never slows down for it.
 */
function startVariantJob(): void {
  if (variantTimer) return
  variantTimer = startRepeatingTask('smaller copies of photos', VARIANT_ROUND_MS, async () => {
    await makePendingVariants()
  })
}

/** The assets bucket exists and holds this version's files; retried while the storage starts, never fatal. */
async function prepareSystemAssets(): Promise<void> {
  try {
    await loadSiteAssets()
    await waitForService('storage', () => prepareFileStore(['assets']), 30)
    const result = await syncSiteAssetsToBucket()
    logger.info('system files in the assets bucket', { ...result })
    await openPublicBuckets()
  }
  catch (error) {
    logger.error('the system files could not be copied to the assets bucket (served from memory meanwhile)', { error: describeError(error) })
  }
}

/** .env's addresses and bucket names must not clash (before the setup they are all that answers). */
function checkEnvironmentAddresses(): void {
  const problems = findStartupNetworkProblems(readEnvBuckets())
  for (const problem of problems) logger.error('.env addresses: fix API_ENTRIES / STORAGE_BUCKET_* (see .env.example)', { ...problem })
}

/** A site of release 16: its bootstrap.json is saved in this release's shape (the original kept beside it). */
async function upgradeFromEarlierRelease(): Promise<void> {
  assertBootstrapReadable()
  try {
    if (await upgradeBootstrapFile()) logger.info('upgrade from 16: bootstrap.json saved with the four buckets (original kept as bootstrap.v16.json)')
  }
  catch (error) {
    logger.error('upgrade from 16: bootstrap.json could not be saved (the upgraded values are used from memory)', { error: describeError(error) })
  }
}

export async function runStartup(): Promise<StartupOutcome> {
  await startLogging()
  await upgradeFromEarlierRelease()
  await ensureKeys(!isSetupComplete())
  if (!isSetupComplete()) checkEnvironmentAddresses()
  void prepareSystemAssets()
  if (!hasDatabase()) {
    announceSetup()
    return 'setup'
  }
  await waitForService('PostgreSQL', () => pingDatabase(getDatabase()))
  await runMigrations()
  await Promise.all([loadNetworkSettings(), loadSiteIdentity()])
  if (!isSetupComplete()) {
    announceSetup()
    return 'setup'
  }
  await startSiteServices()
  return 'ready'
}
