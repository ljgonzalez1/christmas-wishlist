import type { ActionResult } from '#shared/contracts/common'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readRouteUuid } from '#server/core/http/input'
import { translateForRequest } from '#server/core/i18n/request-translation'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { recordAudit } from '#server/modules/audit/audit-service'
import { deleteBackup } from '#server/modules/backups/backup-admin-service'

/** Deletes a backup: its archive from the bucket and its line from the list (16.7.0). */
export default defineApiHandler(async (event): Promise<ActionResult> => {
  const auth = await requireAdmin(event)
  const id = readRouteUuid(event)
  await deleteBackup(id)
  await recordAudit(buildRequestActor(event, auth), 'backup_deleted', { type: 'backup', id })
  return { message: translateForRequest(event, 'common.doneOk') }
})
