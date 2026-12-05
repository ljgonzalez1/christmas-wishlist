import type { ActionResult } from '#shared/contracts/common'
import { defineApiHandler } from '#server/core/http/api-handler'
import { translateForRequest } from '#server/core/i18n/request-translation'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { rescanBackups } from '#server/modules/backups/backup-admin-service'

/** Reads the backups' bucket again: archives put there by hand are listed, vanished ones forgotten (16.7.0). */
export default defineApiHandler(async (event): Promise<ActionResult> => {
  await requireAdmin(event)
  const { added, removed } = await rescanBackups()
  return { message: translateForRequest(event, 'backups.rescanned', { added, removed }) }
})
