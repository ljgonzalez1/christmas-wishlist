import type { BucketRole } from '#shared/contracts/infrastructure'
import { isFrontProxyStorage } from '#server/core/http/front-proxy'
import { openBucketWebsite } from '#server/core/storage/s3-client'
import { describeError, logger } from '#server/core/logging/logger'
import { getStorageBuckets, getStorageConnection } from './storage-config'
import { isRoleOnLegacy, listActiveRoles } from './file-store'

/**
 * 16.12.0: the buckets whose files anyone with their address may download (system files, profile photos, gift photos
 * and their drawings) are served by the bundled storage itself, which the container's front proxy reaches: the files
 * travel storage → proxy → browser without the app. The app bucket (e-mail copies, log copies) and the backups'
 * bucket never are. Opened at start-up and after the setup's end; never fatal (a bucket that cannot be opened keeps
 * going through the app, as until 16.11.2).
 */
const PUBLIC_ROLES: readonly BucketRole[] = ['assets', 'profiles', 'gifts']

export async function openPublicBuckets(): Promise<void> {
  const connection = getStorageConnection()
  if (!isFrontProxyStorage(connection)) return
  const buckets = getStorageBuckets()
  const opened: string[] = []
  for (const role of listActiveRoles()) {
    if (!PUBLIC_ROLES.includes(role) || isRoleOnLegacy(role)) continue
    try {
      await openBucketWebsite(connection, buckets[role])
      opened.push(buckets[role])
    }
    catch (error) {
      logger.warn('a bucket is not served straight from the storage (its files keep going through the app)', { bucket: buckets[role], error: describeError(error) })
    }
  }
  if (opened.length) logger.info('files served straight from the storage', { buckets: opened.join(', ') })
}
