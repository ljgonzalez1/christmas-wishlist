import { TUNING } from '../config/tuning'
import { removeHiddenCharacters } from './invisible-characters'

/** Private sign-in name: [0-9a-z_.-], starts and ends with a letter or digit, no double separators. */
export const USERNAME_PATTERN = /^[0-9a-z]+(?:[_.-][0-9a-z]+)*$/
export const USERNAME_MIN_LENGTH = TUNING.sharedTextUsername.USERNAME_MIN_LENGTH
export const USERNAME_MAX_LENGTH = TUNING.sharedTextUsername.USERNAME_MAX_LENGTH

/**
 * Names that would pass for the site or its staff: never a member's. The names that would hide a page, a file or
 * the API (the first segment of a path) are not listed here: they come from the build and the network settings
 * (`reservedSegments`, see server/modules/infrastructure/reserved-segments), so they follow the code by themselves.
 */
export const IMPERSONATING_USERNAMES: ReadonlySet<string> = new Set([
  'admin', 'administrator', 'administrador', 'administrateur', 'root', 'system', 'sistema', 'support', 'soporte',
  'no-reply', 'noreply', 'postmaster', 'webmaster', 'hostmaster', 'abuse', 'security', 'www', 'null', 'undefined',
])

/** Whether nobody may take this name: it passes for the site's staff, or a path of the site starts with it. */
export function isReservedUsername(username: string, reservedSegments: readonly string[]): boolean {
  return IMPERSONATING_USERNAMES.has(username) || reservedSegments.includes(username)
}

/** Lowercase name without hidden characters; a leading "@" typed out of habit is dropped. */
export function sanitizeUsername(input: unknown): string {
  return typeof input === 'string' ? removeHiddenCharacters(input).trim().toLowerCase().replace(/^@+/, '') : ''
}

export function isValidUsername(username: string): boolean {
  return username.length >= USERNAME_MIN_LENGTH && username.length <= USERNAME_MAX_LENGTH && USERNAME_PATTERN.test(username)
}
