import { createDeferredMessage } from '#shared/i18n/deferred-messages'
import { getDatabase } from '#server/core/database/connection'
import { ValidationError } from '#server/core/errors/app-errors'
import { isUniqueViolation } from '#server/core/errors/database-errors'
import { isUsernameTaken } from '../accounts/account-repository'
import { assertUsernameNotReserved } from '../accounts/reserved-usernames'
import type { Account } from '../accounts/account-types'
import { updateUsername } from '../accounts/credential-repository'
import type { AuditActor } from '../audit/audit-actions'
import { recordAudit } from '../audit/audit-service'
import { assertCurrentPassword } from './password-change-service'

function rejectTakenUsername(): never {
  throw new ValidationError({ newUsername: createDeferredMessage('errors.usernameTaken') })
}

/**
 * The admin renames its own login (chosen at setup). Sessions stay open: they belong to the account, not to the
 * name, and photos are stored by account id.
 */
export async function changeAdminUsername(admin: Account, newUsername: string, password: string, actor: AuditActor): Promise<void> {
  await assertCurrentPassword(admin, password)
  if (newUsername === admin.username) throw new ValidationError({ newUsername: createDeferredMessage('errors.usernameEqual') })
  assertUsernameNotReserved(newUsername, 'newUsername')
  if (await isUsernameTaken(getDatabase(), newUsername)) rejectTakenUsername()
  try {
    await updateUsername(getDatabase(), admin.id, newUsername)
  }
  catch (error) {
    if (isUniqueViolation(error)) rejectTakenUsername()
    throw error
  }
  await recordAudit(actor, 'admin_username_changed', { type: 'user', id: admin.id }, { from: admin.username, to: newUsername })
}
