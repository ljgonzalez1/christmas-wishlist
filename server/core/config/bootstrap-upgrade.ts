import { BUCKET_ROLES, type BucketRole, type StorageBuckets } from '#shared/contracts/infrastructure'

/**
 * bootstrap.json written by release 16 → this release's shape, as a pure function (tested without files).
 *
 * 16 kept ONE bucket for every file inside the storage connection (`storage.bucket`); this release keeps four
 * (assets, profiles, gifts, app) beside it (`buckets`). Upgrading never moves or deletes a file here: the old bucket
 * is remembered as `legacyStorage`, read whenever a file is not yet in its new bucket, and its files are copied into
 * the new ones in the background (server/modules/storage/legacy-storage-upgrade.ts). For the local driver, 16 kept
 * the files at the root of the folder: the legacy "bucket" is then "" (the folder itself).
 */
export interface LegacyStorage {
  /** The single bucket of 16 ("" = the root of the local folder) */
  bucket: string
  /** When every file of it was copied into the four buckets (null: still copying) */
  copiedAt: string | null
}

export interface BootstrapUpgrade {
  /** The file content in this release's shape */
  value: Record<string, unknown>
  /** Whether anything changed (the file is then saved again, after a backup of the original) */
  isChanged: boolean
}

const SUFFIX = '-17'

/** The four names for an upgraded site: .env's, never the old bucket's own name (that one gets "-17" appended). */
export function chooseUpgradeBuckets(envBuckets: StorageBuckets, legacyBucket: string): StorageBuckets {
  const buckets = { ...envBuckets }
  for (const role of BUCKET_ROLES) {
    if (buckets[role] === legacyBucket) buckets[role] = `${legacyBucket.slice(0, 63 - SUFFIX.length)}${SUFFIX}`
  }
  const names = new Set<string>()
  for (const role of BUCKET_ROLES) {
    let name = buckets[role]
    for (let index = 2; names.has(name) || name === legacyBucket; index++) name = `${buckets[role].slice(0, 58)}-${index}`
    names.add(name)
    buckets[role as BucketRole] = name
  }
  return buckets
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** 16's file (or anything older): upgraded; this release's own: returned as it is. */
export function upgradeBootstrapValue(raw: unknown, envBuckets: StorageBuckets): BootstrapUpgrade {
  if (!isRecord(raw)) return { value: {}, isChanged: false }
  const storage = raw.storage
  if (!isRecord(storage) || !('bucket' in storage)) return { value: raw, isChanged: false }
  const { bucket, ...connection } = storage
  const legacyBucket = connection.driver === 'local' ? '' : typeof bucket === 'string' ? bucket.trim().toLowerCase() : ''
  const isSetupDone = typeof raw.setupCompletedAt === 'string'
  const value: Record<string, unknown> = {
    ...raw,
    storage: connection,
    // Before the setup finished nothing was stored: the setup names the buckets as usual
    buckets: isRecord(raw.buckets) ? raw.buckets : isSetupDone ? chooseUpgradeBuckets(envBuckets, legacyBucket) : null,
    legacyStorage: isSetupDone && (legacyBucket || connection.driver === 'local') ? { bucket: legacyBucket, copiedAt: null } satisfies LegacyStorage : null,
  }
  return { value, isChanged: true }
}
