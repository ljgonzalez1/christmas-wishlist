import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { readKey } from '../config/keys-store'

/**
 * Encryption of secrets stored in the database (SMTP password, API keys): AES-256-GCM with a key derived from
 * SETTINGS_KEY. Format: "v1.<iv>.<tag>.<ciphertext>" (base64url parts).
 */
const FORMAT_VERSION = 'v1'
const ALGORITHM = 'aes-256-gcm'

function deriveKey(settingsKey = readKey('SETTINGS_KEY')): Buffer {
  return createHash('sha256').update(`settings:${settingsKey}`).digest()
}

export function encryptSecret(plainText: string): string {
  const initializationVector = randomBytes(12)
  const cipher = createCipheriv(ALGORITHM, deriveKey(), initializationVector)
  const cipherText = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()])
  return [FORMAT_VERSION, initializationVector, cipher.getAuthTag(), cipherText]
    .map(part => (typeof part === 'string' ? part : part.toString('base64url')))
    .join('.')
}

/** The plain text, or null when the value was tampered with or encrypted with another key (16.9.0: or with `settingsKey`). */
export function decryptSecret(sealed: string, settingsKey?: string): string | null {
  const [version, initializationVector, authTag, cipherText] = sealed.split('.')
  if (version !== FORMAT_VERSION || !initializationVector || !authTag || cipherText === undefined) return null
  try {
    const decipher = createDecipheriv(ALGORITHM, deriveKey(settingsKey), Buffer.from(initializationVector, 'base64url'))
    decipher.setAuthTag(Buffer.from(authTag, 'base64url'))
    return Buffer.concat([decipher.update(Buffer.from(cipherText, 'base64url')), decipher.final()]).toString('utf8')
  }
  catch {
    return null
  }
}
