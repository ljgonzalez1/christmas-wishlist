import { Readable } from 'node:stream'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readRouteUuid } from '#server/core/http/input'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { findDownloadableBackup } from '#server/modules/backups/backup-admin-service'
import { buildBackupHandoff } from '#server/modules/backups/backup-handoff'
import { streamBackupArchive } from '#server/modules/backups/backup-store'

/**
 * A backup's archive, to keep on the admin's computer (16.7.0). 16.12.0: behind the container's front proxy the
 * proxy streams it from the storage itself (see backup-handoff); otherwise it is streamed from the bucket by the app,
 * never held in memory.
 */
export default defineApiHandler(async (event) => {
  await requireAdmin(event)
  const { name, bytes } = await findDownloadableBackup(readRouteUuid(event))
  setResponseHeader(event, 'cache-control', 'no-store')
  const handoff = buildBackupHandoff(event, name)
  if (handoff) {
    // The proxy names the file itself (Content-Disposition) and takes type and length from the storage
    setResponseHeader(event, 'x-accel-redirect', handoff)
    return ''
  }
  setResponseHeaders(event, {
    'content-type': 'application/zip', 'content-length': bytes, 'content-disposition': `attachment; filename="${name}"`,
    'x-content-type-options': 'nosniff',
  })
  return sendStream(event, Readable.from(streamBackupArchive(name, bytes)))
})
