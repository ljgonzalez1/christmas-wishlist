import { findCurrentSlot, findDueSlot, readBackupSchedule, type BackupSchedule } from '#shared/domain/backup-schedule'
import { startRepeatingTask } from '#server/core/async/repeating-task'
import { getDatabase } from '#server/core/database/connection'
import { describeError, logger } from '#server/core/logging/logger'
import { readSetting, saveSetting } from '../settings/settings-repository'
import { getSiteSettings } from '../settings/site-settings-service'
import { isBackupGateActive } from './backup-gate'
import { isJobRunning } from './backup-job'
import { startBackup } from './backup-service'

/**
 * Automatic backups (16.7.0): checked every minute (app role only). A slot is written down as attempted BEFORE its
 * backup starts, so whatever happens to that backup (failure, restart, time limit) it is never attempted again: no
 * loop can come from here. A slot that finds a job running waits for the next minute (still the same day).
 */
export const SCHEDULE_SETTING_KEY = 'backup_schedule'
export const LAST_SLOT_SETTING_KEY = 'backup_last_slot'
const CHECK_INTERVAL_MS = 60_000

export async function readBackupScheduleSetting(): Promise<{ schedule: BackupSchedule, lastSlot: string | null }> {
  const database = getDatabase()
  const [stored, lastSlot] = await Promise.all([readSetting(database, SCHEDULE_SETTING_KEY), readSetting(database, LAST_SLOT_SETTING_KEY)])
  return { schedule: readBackupSchedule(stored), lastSlot: typeof lastSlot === 'string' ? lastSlot : null }
}

/**
 * Saves the schedule. A slot of today whose time already passed counts as taken: turning the schedule on (or moving
 * its time earlier) never starts a backup on the spot.
 */
export async function saveBackupScheduleSetting(schedule: BackupSchedule): Promise<void> {
  const { timeZone } = await getSiteSettings()
  const passedSlot = findCurrentSlot(schedule, timeZone, Date.now())
  await getDatabase().begin(async (transaction) => {
    await saveSetting(transaction, SCHEDULE_SETTING_KEY, schedule)
    if (passedSlot) await saveSetting(transaction, LAST_SLOT_SETTING_KEY, passedSlot)
  })
}

async function checkSchedule(): Promise<void> {
  if (isJobRunning() || isBackupGateActive()) return
  const { schedule, lastSlot } = await readBackupScheduleSetting()
  if (!schedule.enabled) return
  const { timeZone } = await getSiteSettings()
  const slot = findDueSlot(schedule, timeZone, Date.now(), lastSlot)
  if (!slot) return
  await saveSetting(getDatabase(), LAST_SLOT_SETTING_KEY, slot)
  try {
    startBackup('automatic')
    logger.info('automatic backup started', { slot })
  }
  catch (error) {
    logger.warn('automatic backup not started', { slot, error: describeError(error) })
  }
}

/** @returns the timer, so the process can stop it on shutdown */
export function startBackupSchedule(): NodeJS.Timeout {
  return startRepeatingTask('backup schedule', CHECK_INTERVAL_MS, checkSchedule)
}
