import { IMPERSONATING_USERNAMES } from './username'
import { removeHiddenCharacters } from './invisible-characters'

/**
 * Names nobody may give to a gift, a group, an extra gift's recipient or themselves (16.6): those that pass for the
 * site's staff ("admin", "soporte"…) and the administrator's own username. Compared without case, spaces, dots,
 * dashes, underscores or a leading "@", so "Santo Admin" counts as "santoadmin". Only checked when a name is given
 * or changed: what is already saved stays.
 * 16.7.0: also the system's own words for its storage and its backups: the buckets' names (assets, profiles, gifts,
 * app and the backups' "bak", or the names this installation gave them) and "backup"/"respaldo".
 */
export const SYSTEM_RESERVED_TERMS = ['bak', 'backup', 'backups', 'respaldo', 'respaldos', 'assets', 'profiles', 'gifts', 'app'] as const
export function reduceName(text: string): string {
  return removeHiddenCharacters(text).normalize('NFKC').trim().toLowerCase().replace(/^@+/, '').replace(/[\s._-]+/g, '')
}

/**
 * Whether this name passes for the staff, for the admin (`adminUsername`: the admin's username, when known) or for
 * the system (`systemTerms`: the bucket names in use, 16.7.0).
 */
export function isReservedName(text: string | null | undefined, adminUsername: string | null, systemTerms: readonly string[] = []): boolean {
  if (!text) return false
  const compact = reduceName(text)
  if (!compact) return false
  if (adminUsername && compact === reduceName(adminUsername)) return true
  for (const reserved of IMPERSONATING_USERNAMES) if (compact === reduceName(reserved)) return true
  for (const reserved of [...SYSTEM_RESERVED_TERMS, ...systemTerms]) if (compact === reduceName(reserved)) return true
  return false
}
