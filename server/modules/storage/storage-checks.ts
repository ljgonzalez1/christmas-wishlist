import { randomBytes } from 'node:crypto'
import { access, mkdir } from 'node:fs/promises'
import { constants as fsConstants } from 'node:fs'
import { join } from 'node:path'
import { BUCKET_ROLES, type BucketRole, type ConnectionCheck, type StorageBuckets, type StorageConnection } from '#shared/contracts/infrastructure'
import { isSetupComplete } from '#server/core/config/bootstrap-file'
import { summarizeProblem } from '#server/core/errors/problem-summary'
import { createBucket, hasBucket } from '#server/core/storage/s3-client'
import { logger } from '#server/core/logging/logger'
import { buildProbeKey } from './file-keys'
import { getStorageBuckets, getStorageConnection } from './storage-config'
import { deleteFromTarget, isRoleOnLegacy, readFromTarget, readLegacyBucket, resolveLegacyTarget, resolveTarget, rolesOnLegacy, writeToTarget, type Target } from './storage-targets'

/** The storage's own checks: buckets created when missing, a small file written and read back, the start-up check. */

/** Each bucket exists (created when missing: the setup's end, every start for assets). */
export async function ensureBuckets(roles: readonly BucketRole[], connection = getStorageConnection(), buckets: StorageBuckets = getStorageBuckets()): Promise<void> {
  for (const role of roles) {
    const target = resolveTarget(role, connection, buckets)
    if (connection.driver === 'local') await mkdir(join(connection.directory, target.bucket), { recursive: true, mode: 0o750 })
    else if (!(await hasBucket(connection, target.bucket))) await createBucket(connection, target.bucket)
  }
}

/** Writes, reads back and deletes a small file: the problem, or null when the target works. */
async function probeTarget(target: Target): Promise<string | null> {
  const key = buildProbeKey(randomBytes(16).toString('hex'))
  const probe = Buffer.from(`lista-navidena storage check ${Date.now()}`)
  await writeToTarget(target, key, probe)
  const readBack = await readFromTarget(target, key, probe.length)
  await deleteFromTarget(target, key)
  return readBack?.equals(probe) ? null : `${target.bucket || target.connection.directory}: the file read back differs from the one written`
}

/** Writes, reads back and deletes a small file in each bucket: the setup's "test" button and the health check. */
export async function checkStorage(connection: StorageConnection, buckets: StorageBuckets, roles: readonly BucketRole[] = BUCKET_ROLES): Promise<ConnectionCheck> {
  try {
    if (connection.driver === 'local') {
      await mkdir(connection.directory, { recursive: true })
      await access(connection.directory, fsConstants.W_OK)
    }
    await ensureBuckets(roles, connection, buckets)
    for (const role of roles) {
      const problem = await probeTarget(resolveTarget(role, connection, buckets))
      if (problem) return { isWorking: false, detail: '', problem }
    }
    const names = roles.map(role => buckets[role]).join(', ')
    return { isWorking: true, detail: connection.driver === 'local' ? `${connection.directory} (${names})` : `${names} @ ${new URL(connection.endpoint).host}`, problem: null }
  }
  catch (error) {
    return { isWorking: false, detail: '', problem: summarizeProblem(error) }
  }
}

/** The buckets in use: only assets before the setup (the setup names and creates the other three). */
export function listActiveRoles(): readonly BucketRole[] {
  return isSetupComplete() ? BUCKET_ROLES : ['assets']
}

/**
 * Start-up: the storage answers and its buckets exist. On a site upgraded from 16 a bucket that cannot be created
 * is not fatal: that role keeps using the old bucket (checked the same way), and the admin is told in the log.
 */
export async function prepareFileStore(roles: readonly BucketRole[] = listActiveRoles()): Promise<void> {
  const connection = getStorageConnection()
  const buckets = getStorageBuckets()
  if (readLegacyBucket() === null) {
    const check = await checkStorage(connection, buckets, roles)
    if (!check.isWorking) throw new Error(`storage: ${check.problem ?? 'not working'}`)
    return
  }
  for (const role of roles) {
    const check = await checkStorage(connection, buckets, [role])
    if (check.isWorking) {
      rolesOnLegacy.delete(role)
      continue
    }
    const legacy = resolveLegacyTarget(role)
    const legacyProblem = legacy ? await probeTarget(legacy).catch((error: unknown) => summarizeProblem(error)) : 'no bucket of 16'
    if (legacyProblem) throw new Error(`storage: ${check.problem ?? 'not working'} (and the bucket of 16: ${legacyProblem})`)
    if (!rolesOnLegacy.has(role)) {
      logger.warn('upgrade from 16: this bucket cannot be created, its files stay in the old bucket (update the storage image or create it by hand)', { bucket: buckets[role], legacyBucket: legacy?.bucket, problem: check.problem })
    }
    rolesOnLegacy.add(role)
  }
}

export async function isFileStoreWritable(): Promise<boolean> {
  try {
    for (const role of listActiveRoles()) {
      if (isRoleOnLegacy(role)) {
        if (await probeTarget(resolveTarget(role))) return false
      }
      else if (!(await checkStorage(getStorageConnection(), getStorageBuckets(), [role])).isWorking) return false
    }
    return true
  }
  catch {
    return false
  }
}
