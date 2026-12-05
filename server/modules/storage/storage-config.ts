import type { BucketRole, StorageBuckets, StorageConnection } from '#shared/contracts/infrastructure'
import { getAppConfig } from '#server/core/config/app-config'
import { getBootstrap } from '#server/core/config/bootstrap-file'
import { findKey } from '#server/core/config/keys-store'

/**
 * Which storage and which buckets. The connection is .env's (STORAGE_*, the bundled Garage by default, its keys
 * from the keys volume) until the setup saves another; it is needed before the setup, because the system's assets
 * live in it. The bucket names: .env's until the setup fixes them (assets is always the one .env named).
 */
export function readEnvStorageConnection(): StorageConnection {
  const config = getAppConfig()
  return {
    driver: config.STORAGE_DRIVER === 'local' || !config.STORAGE_ENDPOINT ? 'local' : 's3',
    endpoint: config.STORAGE_ENDPOINT,
    region: config.STORAGE_REGION,
    accessKey: findKey('STORAGE_ACCESS_KEY') ?? '',
    secretKey: findKey('STORAGE_SECRET_KEY') ?? '',
    forcePathStyle: config.STORAGE_FORCE_PATH_STYLE,
    directory: config.STORAGE_DIRECTORY,
  }
}

export function readEnvBuckets(): StorageBuckets {
  const config = getAppConfig()
  return { assets: config.STORAGE_BUCKET_ASSETS, profiles: config.STORAGE_BUCKET_PROFILES, gifts: config.STORAGE_BUCKET_GIFTS, app: config.STORAGE_BUCKET_APP }
}

export function getStorageConnection(): StorageConnection {
  return getBootstrap().storage ?? readEnvStorageConnection()
}

export function getStorageBuckets(): StorageBuckets {
  return getBootstrap().buckets ?? readEnvBuckets()
}

export function resolveBucketName(role: BucketRole): string {
  return getStorageBuckets()[role]
}

/** Gift photos and their drawn pictures go to "gifts", account photos to "profiles". */
export function selectImageBucket(kind: 'gift' | 'avatar' | 'extra'): 'profiles' | 'gifts' {
  return kind === 'avatar' ? 'profiles' : 'gifts'
}
