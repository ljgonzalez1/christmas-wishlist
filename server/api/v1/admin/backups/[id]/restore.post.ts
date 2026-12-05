import type { BackupJobView } from '#shared/contracts/backups'
import { restoreRequestSchema } from '#shared/validation/backups'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readRouteUuid, readValidatedJson } from '#server/core/http/input'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { recordAudit } from '#server/modules/audit/audit-service'
import { startRestore } from '#server/modules/backups/restore-service'

/**
 * Restores a backup (16.7.0): only one of this very version with these migrations (checked again in full before
 * anything changes). Runs in the background; follow it at /job.
 */
export default defineApiHandler(async (event): Promise<BackupJobView> => {
  const auth = await requireAdmin(event)
  const backupId = readRouteUuid(event)
  const { keepPreviousAsBackup } = await readValidatedJson(event, restoreRequestSchema)
  await recordAudit(buildRequestActor(event, auth), 'backup_restore_started', { type: 'backup', id: backupId }, { keepPreviousAsBackup })
  return await startRestore({ backupId, keepPreviousAsBackup, auth })
})
