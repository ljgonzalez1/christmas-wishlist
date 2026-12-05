import type { UsernameAvailability, UsernameAvailabilityStatus } from '#shared/contracts/account'
import { isReservedName } from '#shared/text/reserved-names'
import { listBucketNames } from '../accounts/reserved-names'
import { isValidUsername, sanitizeUsername } from '#shared/text/username'
import { getDatabase } from '#server/core/database/connection'
import { isUsernameTaken } from '../accounts/account-repository'
import { isUsernameReserved } from '../accounts/reserved-usernames'
import { assertRegistrationOpen, readTicketClaims } from './registration-service'

function classifyUsername(username: string): UsernameAvailabilityStatus | null {
  if (!isValidUsername(username)) return 'invalid'
  return isUsernameReserved(username) ? 'reserved' : null
}

/** "santo.admin" when the admin is "santoadmin" (16.6): it would pass for the admin. */
async function isPassingForAdmin(username: string): Promise<boolean> {
  const [admin] = await getDatabase()<{ username: string }[]>`SELECT username FROM users WHERE role = 'admin' LIMIT 1`
  return isReservedName(username, admin?.username ?? null, listBucketNames())
}

/** While typing (debounced by the page): only holders of a sign-up ticket may ask, one username at a time. */
export async function checkUsernameAvailability(registrationToken: string, rawUsername: string): Promise<UsernameAvailability> {
  await assertRegistrationOpen()
  await readTicketClaims(registrationToken)
  const username = sanitizeUsername(rawUsername)
  const status = classifyUsername(username) ?? (await isPassingForAdmin(username) ? 'reserved' : null)
    ?? (await isUsernameTaken(getDatabase(), username) ? 'taken' : 'available')
  return { username, status }
}
