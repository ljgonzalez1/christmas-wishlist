import { getDatabase } from '#server/core/database/connection'
import { describeError, logger } from '#server/core/logging/logger'
import { isBackupGateActive } from '../backups/backup-gate'

/**
 * 16.12.0: a photo's address is its own place in the storage, "<bucket>/<owner's account id>/<image>.webp", so the
 * server's front proxy can hand it straight to the storage. Pages know an owner by the public id: this keeps public
 * id → account id in memory (a few dozen accounts; neither id ever changes). Read at start-up and after a restore;
 * an account not known yet (created since) makes it read again in the background, and meanwhile its photos get the
 * address of before (served by the app, as until 16.11.2).
 */
const ownerIds = new Map<string, string>()
/** At most one read every so often, however many unknown owners a page has */
const REFRESH_PAUSE_MS = 10_000
let lastReadAt = 0
let reading: Promise<void> | null = null

export function findOwnerId(publicId: string): string | null {
  const ownerId = ownerIds.get(publicId)
  if (ownerId) return ownerId
  if (Date.now() - lastReadAt >= REFRESH_PAUSE_MS) void loadOwnerIds()
  return null
}

/** Every account's ids. Never fatal: photos simply keep the address of before meanwhile. */
export async function loadOwnerIds(): Promise<void> {
  if (reading) return await reading
  if (isBackupGateActive()) return
  lastReadAt = Date.now()
  reading = (async () => {
    try {
      const rows = await getDatabase()<{ id: string, publicId: string }[]>`SELECT id, public_id FROM users`
      ownerIds.clear()
      for (const row of rows) ownerIds.set(row.publicId, row.id)
    }
    catch (error) {
      logger.warn('account ids of photo addresses not read (photos keep their older address meanwhile)', { error: describeError(error) })
    }
    finally {
      reading = null
    }
  })()
  return await reading
}
