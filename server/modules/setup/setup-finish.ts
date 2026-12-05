import type { H3Event } from 'h3'
import type { SetupCompleted } from '#shared/contracts/infrastructure'
import { getLocaleProfile } from '#shared/i18n/locale-profiles'
import type { SetupFinish } from '#shared/validation/infrastructure'
import { saveBootstrap } from '#server/core/config/bootstrap-file'
import { removeKey } from '#server/core/config/keys-store'
import { getDatabase, hasDatabase, type QueryRunner } from '#server/core/database/connection'
import { ConflictError, UnprocessableContentError, ValidationError } from '#server/core/errors/app-errors'
import { findAccountById } from '../accounts/account-repository'
import { recordAudit } from '../audit/audit-service'
import { planSession, startSession } from '../auth/session-service'
import { createAdministrator } from '../bootstrap/administrator-service'
import { markSetupCompleted } from '../bootstrap/setup-state'
import { saveNetworkSettings } from '../infrastructure/network-settings-service'
import { markCurrentSeasonRolledOver } from '../season/season-rollover-service'
import { saveSetting } from '../settings/settings-repository'
import { CURRENCY_SETTING_KEY, SITE_SETTING_KEYS, STRUCTURE_LOCALE_KEY } from '../settings/site-settings'
import { clearSiteSettingsCache } from '../settings/site-settings-service'
import { BUCKET_ROLES } from '#shared/contracts/infrastructure'
import { createDeferredMessage } from '#shared/i18n/deferred-messages'
import { describeError, logger } from '#server/core/logging/logger'
import { assertUsernameNotReserved } from '../accounts/reserved-usernames'
import { assertNetworkSavable } from '../infrastructure/network-checks'
import { listReservedSegments } from '../infrastructure/reserved-segments'
import { syncSiteAssetsToBucket } from '../site-assets/asset-sync'
import { checkStorage } from '../storage/file-store'
import { readEnvBuckets } from '../storage/storage-config'
import { announceSetupCompleted } from './setup-events'

/**
 * The setup's last step, all at once: regional choices (the structure locale is fixed from now on), access rules,
 * addresses, storage and the four buckets (created now; their names never change again), the administrator. Then
 * the system's files are copied into the assets bucket, the site starts its services and the administrator is
 * signed in.
 */
async function saveSiteChoices(runner: QueryRunner, input: SetupFinish): Promise<void> {
  const { locale, access } = input
  const choices: [string, NonNullable<unknown>][] = [
    [STRUCTURE_LOCALE_KEY, locale.structureLocale],
    [SITE_SETTING_KEYS.defaultLocale, locale.defaultLocale],
    [SITE_SETTING_KEYS.defaultLanguage, locale.defaultLanguage],
    [SITE_SETTING_KEYS.timeZone, locale.timeZone],
    [CURRENCY_SETTING_KEY, getLocaleProfile(locale.structureLocale).defaultCurrency],
    [SITE_SETTING_KEYS.registrationMode, access.registrationMode],
    [SITE_SETTING_KEYS.allowRelease, access.allowRelease],
    [SITE_SETTING_KEYS.requireEmailCode, access.requireEmailCode],
    [SITE_SETTING_KEYS.showClaimedSection, access.showClaimedSection],
    [SITE_SETTING_KEYS.ownersSeeClaims, access.ownersSeeClaims],
    [SITE_SETTING_KEYS.allowGiverReveal, access.allowGiverReveal],
    [SITE_SETTING_KEYS.sessionDays, access.sessionDays],
  ]
  for (const [key, value] of choices) await saveSetting(runner, key, value)
}

/** The assets bucket keeps .env's name (its files are there from the first start); the names must be usable paths. */
async function assertFinishable(input: SetupFinish): Promise<void> {
  const fixedAssets = readEnvBuckets().assets
  if (input.buckets.assets !== fixedAssets) throw new ValidationError({ 'buckets.assets': createDeferredMessage('validation.bucketFixed', { name: fixedAssets }) })
  await assertNetworkSavable(getDatabase(), input.network, input.buckets)
  assertUsernameNotReserved(input.administrator.username, 'administrator.username', listReservedSegments(input.network, input.buckets))
  const storageCheck = await checkStorage(input.storage, input.buckets, BUCKET_ROLES)
  if (!storageCheck.isWorking) throw new UnprocessableContentError('errors.connectionFailed', { problem: storageCheck.problem ?? '' })
}

export async function finishSetup(event: H3Event, input: SetupFinish): Promise<SetupCompleted> {
  if (!hasDatabase()) throw new ConflictError('errors.databaseFirst')
  await assertFinishable(input)
  const adminId = await getDatabase().begin(async (transaction) => {
    await saveSiteChoices(transaction, input)
    await saveNetworkSettings(transaction, input.network)
    const accountId = await createAdministrator(transaction, input.administrator, input.locale.defaultLocale)
    await markSetupCompleted(transaction)
    await markCurrentSeasonRolledOver(transaction, input.locale.timeZone)
    return accountId
  })
  await saveBootstrap({ storage: input.storage, buckets: input.buckets, setupCompletedAt: new Date().toISOString() })
  clearSiteSettingsCache()
  // Another storage than .env's: its assets bucket gets this version's files now (the pages use them at once)
  await syncSiteAssetsToBucket().catch(error => logger.error('the system files could not be copied to the assets bucket', { error: describeError(error) }))
  // The code opened the setup; installed, it opens nothing and is not kept
  await removeKey('SETUP_CODE')
  // Started before signing in: a session issued earlier would carry no deployment ID and be refused at once
  await announceSetupCompleted()
  await recordAudit({ actorId: adminId, impersonatorId: null, ip: null }, 'setup_completed', { type: 'settings', id: 'setup' })
  const admin = await findAccountById(getDatabase(), adminId)
  if (admin) await startSession(event, admin, planSession({ remember: true, impersonatorId: null, sessionDays: input.access.sessionDays }))
  return { redirect: '/admin' }
}
