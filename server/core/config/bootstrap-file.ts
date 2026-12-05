import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import type { DatabaseConnection, StorageBuckets, StorageConnection } from '#shared/contracts/infrastructure'
import { databaseConnectionSchema, storageBucketsSchema, storageConnectionSchema } from '#shared/validation/infrastructure'
import { writeFileAtomically } from '../files/atomic-write'
import { getAppConfig } from './app-config'
import { upgradeBootstrapValue, type LegacyStorage } from './bootstrap-upgrade'

/**
 * bootstrap.json in the keys volume: what the app needs before it can read its database — the database itself, the
 * file storage when the setup chose another than .env's, and the four bucket names it fixed — plus the moment the
 * setup finished. Written only by the setup and by the admin's
 * infrastructure pages; readable by the sentinel.
 */
export interface Bootstrap {
  database: DatabaseConnection | null
  storage: StorageConnection | null
  /** Fixed by the setup, never changed afterwards (null before: .env's) */
  buckets: StorageBuckets | null
  setupCompletedAt: string | null
  /** A site upgraded from 16: its single old bucket, read until every file was copied (see bootstrap-upgrade) */
  legacyStorage: LegacyStorage | null
}

const BOOTSTRAP_FILE = 'bootstrap.json'
const BOOTSTRAP_FILE_MODE = 0o600

const bootstrapSchema = z.object({
  database: databaseConnectionSchema.nullable().default(null),
  storage: storageConnectionSchema.nullable().default(null),
  buckets: storageBucketsSchema.nullable().default(null),
  setupCompletedAt: z.string().nullable().default(null),
  legacyStorage: z.object({ bucket: z.string().max(63), copiedAt: z.string().nullable() }).nullable().default(null),
})

const EMPTY_BOOTSTRAP: Bootstrap = { database: null, storage: null, buckets: null, setupCompletedAt: null, legacyStorage: null }
let cachedBootstrap: Bootstrap | null = null
/** The file as 16 wrote it, waiting to be saved in this release's shape (upgradeBootstrapFile) */
let pendingUpgrade: Record<string, unknown> | null = null

function resolveBootstrapPath(): string {
  return join(getAppConfig().KEYS_DIR, BOOTSTRAP_FILE)
}

function readEnvBucketNames(): StorageBuckets {
  const config = getAppConfig()
  return { assets: config.STORAGE_BUCKET_ASSETS, profiles: config.STORAGE_BUCKET_PROFILES, gifts: config.STORAGE_BUCKET_GIFTS, app: config.STORAGE_BUCKET_APP }
}

/**
 * The file in this release's shape. One written by 16 is understood as it is (and saved upgraded at start-up, see
 * upgradeBootstrapFile); a file that cannot be read at all never turns a finished site back into a setup silently:
 * the start-up stops instead (assertBootstrapReadable).
 */
let unreadableReason: string | null = null

function readBootstrapFile(): Bootstrap {
  const path = resolveBootstrapPath()
  if (!existsSync(path)) return EMPTY_BOOTSTRAP
  try {
    const upgrade = upgradeBootstrapValue(JSON.parse(readFileSync(path, 'utf8')), readEnvBucketNames())
    pendingUpgrade = upgrade.isChanged ? upgrade.value : null
    const parsed = bootstrapSchema.safeParse(upgrade.value)
    unreadableReason = parsed.success ? null : parsed.error.issues.slice(0, 3).map(issue => `${issue.path.join('.')}: ${issue.message}`).join('; ')
    return parsed.success ? parsed.data : EMPTY_BOOTSTRAP
  }
  catch (error) {
    unreadableReason = error instanceof Error ? error.message : String(error)
    return EMPTY_BOOTSTRAP
  }
}

/** Start-up: an existing bootstrap.json that cannot be understood stops the app (it would otherwise reopen the setup). */
export function assertBootstrapReadable(): void {
  getBootstrap()
  if (unreadableReason) throw new Error(`${BOOTSTRAP_FILE} in the keys volume cannot be read (${unreadableReason}); fix or restore it, nothing was changed`)
}

/**
 * Start-up: a file written by 16 is saved in this release's shape, after keeping the original beside it
 * (bootstrap.v16.json, never overwritten). Returns whether it was upgraded now.
 */
export async function upgradeBootstrapFile(): Promise<boolean> {
  getBootstrap()
  if (!pendingUpgrade) return false
  const backup = join(getAppConfig().KEYS_DIR, 'bootstrap.v16.json')
  if (!existsSync(backup)) await writeFileAtomically(backup, readFileSync(resolveBootstrapPath(), 'utf8'), BOOTSTRAP_FILE_MODE)
  await writeFileAtomically(resolveBootstrapPath(), `${JSON.stringify(pendingUpgrade, null, 2)}\n`, BOOTSTRAP_FILE_MODE)
  pendingUpgrade = null
  cachedBootstrap = readBootstrapFile()
  return true
}

export function getBootstrap(): Bootstrap {
  cachedBootstrap ??= readBootstrapFile()
  return cachedBootstrap
}

/** Reads the file again (the sentinel follows the app's changes). */
export function reloadBootstrap(): Bootstrap {
  cachedBootstrap = readBootstrapFile()
  return cachedBootstrap
}

export async function saveBootstrap(changes: Partial<Bootstrap>): Promise<void> {
  if (pendingUpgrade) await upgradeBootstrapFile()
  const next = { ...getBootstrap(), ...changes }
  await writeFileAtomically(resolveBootstrapPath(), `${JSON.stringify(next, null, 2)}\n`, BOOTSTRAP_FILE_MODE)
  cachedBootstrap = next
}

/** The setup is over once it saved its last step; until then every host may open it. */
export function isSetupComplete(): boolean {
  const bootstrap = getBootstrap()
  return bootstrap.database !== null && bootstrap.setupCompletedAt !== null
}
