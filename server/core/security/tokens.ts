import { VERIFICATION_CODE_LENGTH } from '#shared/constants/limits'
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto'
import { readKey } from '../config/keys-store'

/** Letters and digits that cannot be confused with each other when read aloud or typed (no 0/O, 1/I/L). */
const CODE_DIGITS = '0123456789'

function pickCharacters(alphabet: string, length: number): string {
  return Array.from({ length }, () => alphabet[randomInt(alphabet.length)]).join('')
}

/** 256-bit random token for links sent by e-mail (stored only as a hash). */
export function createRandomToken(): string {
  return randomBytes(32).toString('base64url')
}

/** Unguessable identifier of a stored image (128 bits). */
export function createImageId(): string {
  return randomBytes(16).toString('base64url')
}

/** Digits only (typed into one box per digit; the numeric keypad opens on phones). */
export function createVerificationCode(): string {
  return pickCharacters(CODE_DIGITS, VERIFICATION_CODE_LENGTH)
}

/** Short identifier shown in URLs instead of the internal UUID (12 hexadecimal characters). */
export function createPublicId(): string {
  return randomBytes(6).toString('hex')
}

/** Keyed hash of a token: a leaked database alone cannot turn stored hashes into working links. */
export function hashToken(token: string): string {
  return createHmac('sha256', readKey('JWT_SECRET')).update(`tok:${token}`).digest('hex')
}

export function computeSha256(content: string | Buffer): string {
  return createHash('sha256').update(content).digest('hex')
}

/** Constant-time comparison of two secrets. */
export function areSecretsEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left)
  const rightBuffer = Buffer.from(right)
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer)
}
