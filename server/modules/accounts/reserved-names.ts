import { createDeferredMessage } from '#shared/i18n/deferred-messages'
import { getAppConfig } from '#server/core/config/app-config'
import { getStorageBuckets } from '../storage/storage-config'
import { isReservedName } from '#shared/text/reserved-names'
import { getDatabase } from '#server/core/database/connection'
import { ValidationError } from '#server/core/errors/app-errors'

/** The names of the buckets this installation uses (16.7.0): nobody may take them as a name. */
export function listBucketNames(): string[] {
  return [...Object.values(getStorageBuckets()), getAppConfig().STORAGE_BUCKET_BACKUPS]
}

async function readAdminUsername(): Promise<string | null> {
  const [row] = await getDatabase()<{ username: string }[]>`SELECT username FROM users WHERE role = 'admin' LIMIT 1`
  return row?.username ?? null
}

/**
 * Refuses new names that pass for the staff or for the admin (shared/text/reserved-names): `names` maps each form
 * field to the name given (undefined or null: not given, nothing to check).
 */
export async function assertNamesNotReserved(names: Readonly<Record<string, string | null | undefined>>): Promise<void> {
  const given = Object.entries(names).filter((entry): entry is [string, string] => typeof entry[1] === 'string' && entry[1].trim() !== '')
  if (!given.length) return
  const adminUsername = await readAdminUsername()
  const buckets = listBucketNames()
  const reserved = given.filter(([, name]) => isReservedName(name, adminUsername, buckets))
  if (!reserved.length) return
  const message = createDeferredMessage('validation.nameReserved')
  throw new ValidationError(Object.fromEntries(reserved.map(([field]) => [field, message])))
}
