import type { ActionResult } from '#shared/contracts/common'
import { backupScheduleSchema } from '#shared/validation/backups'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { translateForRequest } from '#server/core/i18n/request-translation'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { recordAudit } from '#server/modules/audit/audit-service'
import { saveBackupScheduleSetting } from '#server/modules/backups/backup-schedule-service'

/** The automatic backups: on or off, daily, weekly or monthly, at a time of the site's time zone (16.7.0). */
export default defineApiHandler(async (event): Promise<ActionResult> => {
  const auth = await requireAdmin(event)
  const schedule = await readValidatedJson(event, backupScheduleSchema)
  await saveBackupScheduleSetting(schedule)
  await recordAudit(buildRequestActor(event, auth), 'backup_schedule_updated', { type: 'settings', id: 'backup_schedule' }, {
    enabled: schedule.enabled, frequency: schedule.frequency, time: schedule.time,
  })
  return { message: translateForRequest(event, 'common.savedOk') }
})
