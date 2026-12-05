import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import webpush from 'web-push'
import { getAppConfig } from '#server/core/config/app-config'
import { writeFileAtomically } from '#server/core/files/atomic-write'
import { logger } from '#server/core/logging/logger'

/**
 * The VAPID key pair that signs every web push (RFC 8292): a NEW file in the keys volume (VAPID_KEYS, JSON), made
 * the first time push is needed and kept forever. Replacing it would only make browsers subscribe again.
 */
export interface VapidKeys {
  publicKey: string
  privateKey: string
}

const VAPID_FILE = 'VAPID_KEYS'
const KEY_PATTERN = /^[A-Za-z0-9_-]{40,100}$/
let loading: Promise<VapidKeys> | null = null

function isVapidKeys(value: unknown): value is VapidKeys {
  const keys = value as Partial<VapidKeys> | null
  return !!keys && typeof keys.publicKey === 'string' && typeof keys.privateKey === 'string' && KEY_PATTERN.test(keys.publicKey) && KEY_PATTERN.test(keys.privateKey)
}

async function loadOrCreate(): Promise<VapidKeys> {
  const path = join(getAppConfig().KEYS_DIR, VAPID_FILE)
  const stored = await readFile(path, 'utf8').then(text => JSON.parse(text) as unknown).catch(() => null)
  if (isVapidKeys(stored)) return stored
  const created = webpush.generateVAPIDKeys()
  await writeFileAtomically(path, `${JSON.stringify(created)}\n`, 0o600)
  logger.info('web push keys created', { file: VAPID_FILE })
  return created
}

export function getVapidKeys(): Promise<VapidKeys> {
  loading ??= loadOrCreate().catch((error: unknown) => {
    loading = null
    throw error
  })
  return loading
}

/** 16.9.0: read the keys again (a restored backup brought another installation's pair). */
export function forgetVapidKeys(): void {
  loading = null
}

/** The file's current content (null when there is none yet). */
export async function readVapidFile(): Promise<VapidKeys | null> {
  const stored = await readFile(join(getAppConfig().KEYS_DIR, VAPID_FILE), 'utf8').then(text => JSON.parse(text) as unknown).catch(() => null)
  return isVapidKeys(stored) ? stored : null
}

export async function writeVapidFile(keys: VapidKeys): Promise<void> {
  await writeFileAtomically(join(getAppConfig().KEYS_DIR, VAPID_FILE), `${JSON.stringify(keys)}\n`, 0o600)
  loading = null
}
