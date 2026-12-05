import type { BucketRole } from '#shared/contracts/infrastructure'
import type { QueryRunner } from '#server/core/database/connection'

/**
 * The files of the file store that no other row points at (table store_files): shared drawings and published copies
 * of the log. The clean-up job deletes what expired or stopped being used.
 */
export type StoreFilePurpose = 'art' | 'log'

export interface StoreFileRecord {
  bucket: BucketRole
  key: string
  purpose: StoreFilePurpose
  label: string
  bytes: number
  createdAt: Date
  usedAt: Date
  expiresAt: Date | null
}

export interface NewStoreFile {
  bucket: BucketRole
  key: string
  purpose: StoreFilePurpose
  label?: string
  bytes: number
  expiresAt?: Date | null
}

export async function recordStoreFile(runner: QueryRunner, file: NewStoreFile): Promise<void> {
  await runner`
    INSERT INTO store_files (bucket, key, purpose, label, bytes, expires_at)
    VALUES (${file.bucket}, ${file.key}, ${file.purpose}, ${file.label ?? ''}, ${file.bytes}, ${file.expiresAt ?? null})
    ON CONFLICT (bucket, key) DO UPDATE SET bytes = EXCLUDED.bytes, label = EXCLUDED.label, expires_at = EXCLUDED.expires_at, used_at = now()`
}

/** Marks a shared drawing as used (at most once an hour per file, so busy pictures do not write on every gift). */
export async function touchStoreFile(runner: QueryRunner, bucket: BucketRole, key: string): Promise<void> {
  await runner`UPDATE store_files SET used_at = now() WHERE bucket = ${bucket} AND key = ${key} AND used_at < now() - interval '1 hour'`
}

/** A published copy of the log, only while it has not expired. */
export async function findLiveLogCopy(runner: QueryRunner, key: string): Promise<StoreFileRecord | null> {
  const [row] = await runner<StoreFileRecord[]>`
    SELECT bucket, key, purpose, label, bytes, created_at, used_at, expires_at FROM store_files
    WHERE bucket = 'app' AND key = ${key} AND purpose = 'log' AND expires_at > now()`
  return row ?? null
}

/** Earlier copies of the same log file (the newest replaces them). */
export async function listLogCopies(runner: QueryRunner, label: string): Promise<string[]> {
  const rows = await runner<{ key: string }[]>`SELECT key FROM store_files WHERE bucket = 'app' AND purpose = 'log' AND label = ${label}`
  return rows.map(row => row.key)
}

/** Copies of the log past their expiry, and shared drawings nobody used for `unusedDays`. */
export async function listDisposableStoreFiles(runner: QueryRunner, unusedDays: number, limit: number): Promise<{ bucket: BucketRole, key: string }[]> {
  return await runner<{ bucket: BucketRole, key: string }[]>`
    SELECT bucket, key FROM store_files
    WHERE (purpose = 'log' AND expires_at <= now())
       OR (purpose = 'art' AND used_at < now() - make_interval(days => ${unusedDays}))
    ORDER BY used_at LIMIT ${limit}`
}

export async function forgetStoreFile(runner: QueryRunner, bucket: BucketRole, key: string): Promise<void> {
  await runner`DELETE FROM store_files WHERE bucket = ${bucket} AND key = ${key}`
}

/** Whether a file of a bucket is one the app keeps track of (the housekeeping never deletes those). */
export async function listTrackedKeys(runner: QueryRunner, bucket: BucketRole, keys: readonly string[]): Promise<Set<string>> {
  if (!keys.length) return new Set()
  const rows = await runner<{ key: string }[]>`SELECT key FROM store_files WHERE bucket = ${bucket} AND key = ANY(${keys as string[]}::text[])`
  return new Set(rows.map(row => row.key))
}
