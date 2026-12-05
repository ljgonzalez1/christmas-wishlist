import type { BackupOverview } from '#shared/contracts/backups'
import { defineApiHandler, preventCaching } from '#server/core/http/api-handler'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { getBackupOverview } from '#server/modules/backups/backup-admin-service'

/** The backups (16.7.0): the list with each one's compatibility, the schedule and the running (or last) job. */
export default defineApiHandler(async (event): Promise<BackupOverview> => {
  await requireAdmin(event)
  preventCaching(event)
  return await getBackupOverview()
})
