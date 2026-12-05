import type { ActionResult } from '#shared/contracts/common'
import { defineApiHandler } from '#server/core/http/api-handler'
import { translateForRequest } from '#server/core/i18n/request-translation'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { recordAudit } from '#server/modules/audit/audit-service'
import { receiveUploadedBackup } from '#server/modules/backups/backup-upload'

/** A backup from the admin's computer (the body is the ZIP itself), saved and listed like the others (16.7.0). */
export default defineApiHandler(async (event): Promise<ActionResult> => {
  const auth = await requireAdmin(event)
  const name = await receiveUploadedBackup(event.node.req, Number(getRequestHeader(event, 'content-length') ?? 0))
  await recordAudit(buildRequestActor(event, auth), 'backup_uploaded', null, { name })
  return { message: translateForRequest(event, 'backups.uploaded', { name }) }
})
