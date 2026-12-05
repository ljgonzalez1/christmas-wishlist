import { findLastCelebrationEnd } from '#shared/i18n/countdown'
import { getDatabase, type QueryRunner } from '#server/core/database/connection'
import { logger } from '#server/core/logging/logger'
import { recordAudit } from '../audit/audit-service'
import { getSiteSettings } from '../settings/site-settings-service'
import { discardGivenGifts, readLastRolloverYear, saveLastRolloverYear } from './season-rollover-repository'

/**
 * Once a year, when the 24 hours of Christmas end (site time zone), the season's claimed gifts are taken as given
 * and removed for giver and owner alike; everything else stays (free gifts, lists, budgets). Runs at most once per
 * season, also when the server was down at that moment.
 */
const SYSTEM_ACTOR = { actorId: null, impersonatorId: null, ip: null }

export async function applySeasonRollover(nowMs = Date.now()): Promise<void> {
  const { timeZone } = await getSiteSettings()
  const { year } = findLastCelebrationEnd(nowMs, timeZone)
  const discarded = await getDatabase().begin(async (transaction) => {
    await transaction`SELECT pg_advisory_xact_lock(hashtext('lista-navidena-season-rollover'))`
    const lastYear = await readLastRolloverYear(transaction)
    if (lastYear !== null && lastYear >= year) return null
    const result = lastYear === null ? null : await discardGivenGifts(transaction)
    await saveLastRolloverYear(transaction, year)
    return result
  })
  if (!discarded) return
  logger.info('season rollover: claimed gifts taken as given', { season: year, ...discarded })
  await recordAudit(SYSTEM_ACTOR, 'season_rollover', { type: 'settings', id: String(year) }, { ...discarded })
}

/** The setup marks the latest season as already rolled over, so nothing is removed right after installing. */
export async function markCurrentSeasonRolledOver(runner: QueryRunner, timeZone: string): Promise<void> {
  await saveLastRolloverYear(runner, findLastCelebrationEnd(Date.now(), timeZone).year)
}
