import type { BackupJobView } from '#shared/contracts/backups'
import { defineApiHandler, preventCaching } from '#server/core/http/api-handler'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { readJobView } from '#server/modules/backups/backup-job'

/**
 * The running backup or restore (or the last one): its single progress bar and its log. Answers from memory, also
 * while the job holds the database (the admin's session is then recognised without it).
 */
export default defineApiHandler(async (event): Promise<{ job: BackupJobView | null }> => {
  await requireAdmin(event)
  preventCaching(event)
  return { job: readJobView() }
})
