import { TUNING } from '../config/tuning'
import { removeHiddenCharacters } from './invisible-characters'

export const EMAIL_PATTERN = /^[a-z0-9](?:[a-z0-9._%+-]{0,62}[a-z0-9])?@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/
export const EMAIL_MAX_LENGTH = TUNING.sharedTextEmail.EMAIL_MAX_LENGTH

/** Lowercase address without hidden characters or surrounding spaces. */
export function sanitizeEmail(input: unknown): string {
  return typeof input === 'string' ? removeHiddenCharacters(input).trim().toLowerCase() : ''
}

export function isValidEmail(email: string): boolean {
  return email.length <= EMAIL_MAX_LENGTH && EMAIL_PATTERN.test(email) && !email.includes('..')
}
