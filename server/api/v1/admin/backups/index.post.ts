import type { BackupJobView } from '#shared/contracts/backups'
import { defineApiHandler } from '#server/core/http/api-handler'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { recordAudit } from '#server/modules/audit/audit-service'
import { startBackup } from '#server/modules/backups/backup-service'

/** A backup now (16.7.0), whether the automatic ones are on or not. Runs in the background; follow it at /job. */
export default defineApiHandler(async (event): Promise<BackupJobView> => {
  const auth = await requireAdmin(event)
  await recordAudit(buildRequestActor(event, auth), 'backup_started', null, { origin: 'manual' })
  return startBackup('manual')
})
