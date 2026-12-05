import { createHmac } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { isTechnicallyValidPassword } from '#shared/password/characters'
import { getAppConfig } from '../config/app-config'
import { readKey, readPreviousPeppers } from '../config/keys-store'

const BCRYPT_HASH_PATTERN = /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/
const TIMING_DECOY_PASSWORD = 'timing-decoy-password'

let decoyHash: Promise<string> | null = null

/**
 * bcrypt reads only 72 bytes, so passwords (up to 255 characters) are first condensed with HMAC-SHA256 keyed with
 * the pepper, a secret kept outside the database.
 */
function condensePassword(password: string, pepper = readKey('PASSWORD_PEPPER')): string {
  return createHmac('sha256', pepper).update(password, 'utf8').digest('base64')
}

/** 16.9.0: hashes that matched with the pepper of a restored installation (hashed again at the sign-in). */
const matchedWithPreviousPepper = new Set<string>()
const PREVIOUS_MATCHES_KEPT = 1000

/** A password saved under the pepper of another installation whose backup was restored here (16.9.0). */
async function matchesPreviousPepper(password: string, storedHash: string): Promise<boolean> {
  for (const pepper of readPreviousPeppers()) {
    if (await bcrypt.compare(condensePassword(password, pepper), storedHash)) {
      if (matchedWithPreviousPepper.size >= PREVIOUS_MATCHES_KEPT) matchedWithPreviousPepper.clear()
      matchedWithPreviousPepper.add(storedHash)
      return true
    }
  }
  return false
}

function getDecoyHash(): Promise<string> {
  decoyHash ??= bcrypt.hash(TIMING_DECOY_PASSWORD, getAppConfig().BCRYPT_COST)
  return decoyHash
}

/** Hashes a password that already passed the policy that applies to its owner. */
export async function hashPassword(password: string): Promise<string> {
  if (!isTechnicallyValidPassword(password)) throw new Error('Refusing to hash a technically invalid password')
  const hash = await bcrypt.hash(condensePassword(password), getAppConfig().BCRYPT_COST)
  if (!BCRYPT_HASH_PATTERN.test(hash)) throw new Error('Unexpected bcrypt output')
  return hash
}

/**
 * Whether the password matches the stored hash. bcrypt always runs (with a decoy for malformed input), so the
 * response time reveals nothing. Only technical limits apply: passwords chosen under an older policy keep working.
 */
export async function isPasswordCorrect(password: string, storedHash: string | null): Promise<boolean> {
  const isHashValid = storedHash !== null && BCRYPT_HASH_PATTERN.test(storedHash)
  const isInputValid = isTechnicallyValidPassword(password)
  const matches = await bcrypt.compare(
    isInputValid ? condensePassword(password) : TIMING_DECOY_PASSWORD,
    isHashValid ? storedHash : await getDecoyHash(),
  )
  if (!matches && isHashValid && isInputValid && storedHash && await matchesPreviousPepper(password, storedHash)) return true
  return matches && isHashValid && isInputValid
}

/** Whether the hash was made with another cost (or another installation's pepper): re-hashed on the next sign-in. */
export function isRehashNeeded(storedHash: string): boolean {
  if (matchedWithPreviousPepper.delete(storedHash)) return true
  return Number(storedHash.slice(4, 6)) !== getAppConfig().BCRYPT_COST
}
