import { z } from 'zod'
import { BACKUP_FREQUENCIES, BACKUP_TIME_PATTERN } from '../domain/backup-schedule'

/** Backups (16.7.0): the automatic schedule and a restore's choices. */
export const backupScheduleSchema = z.strictObject({
  enabled: z.boolean(),
  frequency: z.enum(BACKUP_FREQUENCIES),
  time: z.string().regex(BACKUP_TIME_PATTERN),
  weekday: z.number().int().min(0).max(6),
  monthDay: z.number().int().min(1).max(31),
})

export const restoreRequestSchema = z.strictObject({
  /** Keep the site as it is now as a backup of its own (kind "pre_restore") before replacing it */
  keepPreviousAsBackup: z.boolean(),
})
