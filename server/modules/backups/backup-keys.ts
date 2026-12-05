import { createHash } from 'node:crypto'
import { findKey, isKeyFromEnvironment, addPreviousPepper, readKeyFileValue, writeKey, removeKey } from '#server/core/config/keys-store'
import { resealMailSecrets } from '../mail/mail-settings-service'
import { readVapidFile, writeVapidFile, forgetVapidKeys, type VapidKeys } from '../push/vapid-keys'

/**
 * The keys that travel in a backup (16.9.0), so a backup made on one machine can be restored on another like a
 * machine move: the keys that read the data (JWT_SECRET, PASSWORD_PEPPER, SETTINGS_KEY), the web push pair and, for
 * reference, the database's and storage's own keys. A backup is therefore as secret as the .env.
 *
 * On restore the data keys are adopted: written to the keys volume when .env does not fix them; when .env fixes a
 * different one, the data is made to fit instead (mail secrets sealed again with this SETTINGS_KEY; passwords still
 * accepted with the restored pepper and hashed again at the next sign-in; sessions end anyway). The containers keep
 * their own database and storage keys: they are this machine's.
 */
export const KEYS_FORMAT = 1
const DATA_KEYS = ['JWT_SECRET', 'PASSWORD_PEPPER', 'SETTINGS_KEY'] as const
type DataKey = typeof DATA_KEYS[number]
const SECRET_PATTERN = /^[\x21-\x7e]{8,512}$/

export interface BackupKeys {
  format: number
  JWT_SECRET: string
  PASSWORD_PEPPER: string
  SETTINGS_KEY: string
  vapid: VapidKeys | null
  /** For reference only (never applied): this machine's containers have their own */
  POSTGRES_PASSWORD: string | null
  STORAGE_ACCESS_KEY: string | null
  STORAGE_SECRET_KEY: string | null
}

export async function collectBackupKeys(): Promise<BackupKeys> {
  const read = (name: DataKey): string => {
    const value = findKey(name)
    if (!value) throw new Error(`The key ${name} is missing`)
    return value
  }
  return {
    format: KEYS_FORMAT, JWT_SECRET: read('JWT_SECRET'), PASSWORD_PEPPER: read('PASSWORD_PEPPER'), SETTINGS_KEY: read('SETTINGS_KEY'),
    vapid: await readVapidFile(), POSTGRES_PASSWORD: findKey('POSTGRES_PASSWORD'), STORAGE_ACCESS_KEY: findKey('STORAGE_ACCESS_KEY'),
    STORAGE_SECRET_KEY: findKey('STORAGE_SECRET_KEY'),
  }
}

export function serializeBackupKeys(keys: BackupKeys): { content: Buffer, sha256: string } {
  const content = Buffer.from(`${JSON.stringify(keys, null, 2)}\n`)
  return { content, sha256: createHash('sha256').update(content).digest('hex') }
}

/** The keys read back from a backup, or null when they are not shaped as expected. */
export function parseBackupKeys(content: Buffer): BackupKeys | null {
  try {
    const keys = JSON.parse(content.toString('utf8')) as Partial<BackupKeys>
    const isShaped = keys.format === KEYS_FORMAT && DATA_KEYS.every(name => typeof keys[name] === 'string' && SECRET_PATTERN.test(keys[name]))
      && (keys.vapid === null || (typeof keys.vapid?.publicKey === 'string' && typeof keys.vapid.privateKey === 'string'))
    return isShaped ? keys as BackupKeys : null
  }
  catch {
    return null
  }
}

/** What adopting the keys changed, to undo it when the restore goes back. */
export interface KeyAdoption {
  files: { name: DataKey, previous: string | null }[]
  vapidPrevious: VapidKeys | null | undefined
  pepperKept: boolean
  mailSecretsResealed: number
}

export async function adoptBackupKeys(keys: BackupKeys): Promise<KeyAdoption> {
  const adoption: KeyAdoption = { files: [], vapidPrevious: undefined, pepperKept: false, mailSecretsResealed: 0 }
  for (const name of DATA_KEYS) {
    if (findKey(name) === keys[name]) continue
    if (!isKeyFromEnvironment(name)) {
      adoption.files.push({ name, previous: readKeyFileValue(name) })
      await writeKey(name, keys[name])
    }
    else if (name === 'PASSWORD_PEPPER') {
      await addPreviousPepper(keys.PASSWORD_PEPPER)
      adoption.pepperKept = true
    }
    else if (name === 'SETTINGS_KEY') {
      adoption.mailSecretsResealed = await resealMailSecrets(keys.SETTINGS_KEY)
    }
  }
  const currentVapid = await readVapidFile()
  if (keys.vapid && (currentVapid?.publicKey !== keys.vapid.publicKey || currentVapid.privateKey !== keys.vapid.privateKey)) {
    adoption.vapidPrevious = currentVapid
    await writeVapidFile(keys.vapid)
  }
  return adoption
}

/** Back to this machine's own keys (the database went back to its previous state too). */
export async function undoKeyAdoption(adoption: KeyAdoption): Promise<void> {
  for (const file of adoption.files) {
    if (file.previous) await writeKey(file.name, file.previous)
    else await removeKey(file.name)
  }
  if (adoption.vapidPrevious) await writeVapidFile(adoption.vapidPrevious)
  forgetVapidKeys()
}

/** A short description for the job's log (never a value). */
export function describeAdoption(adoption: KeyAdoption): Record<string, number> {
  return { adopted: adoption.files.length, pepper: adoption.pepperKept ? 1 : 0, resealed: adoption.mailSecretsResealed, push: adoption.vapidPrevious === undefined ? 0 : 1 }
}
