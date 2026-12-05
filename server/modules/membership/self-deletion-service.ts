import { BASE_DICTIONARIES } from '#shared/i18n/dictionaries'
import { createDeferredMessage } from '#shared/i18n/deferred-messages'
import { sanitizeText } from '#shared/text/sanitize-text'
import { ValidationError } from '#server/core/errors/app-errors'
import type { Account } from '../accounts/account-types'
import type { AuditActor } from '../audit/audit-actions'
import { recordAudit } from '../audit/audit-service'
import { assertCurrentPassword } from '../credentials/password-change-service'
import { deleteMemberWithNotice } from './membership-lifecycle-service'

/** The confirmation word in any of the app's languages ("ELIMINAR", "DELETE", "SUPPRIMER"…). */
function isConfirmationWord(typed: string): boolean {
  const word = sanitizeText(typed).toUpperCase()
  return Object.values(BASE_DICTIONARIES).some(messages => messages.settings.deleteWordValue.toUpperCase() === word)
}

/** A member deletes their own account with their password and the confirmation word. */
export async function deleteOwnAccount(account: Account, password: string, confirmation: string, actor: AuditActor): Promise<void> {
  if (!isConfirmationWord(confirmation)) {
    throw new ValidationError({ confirm: createDeferredMessage('errors.confirmDelete', { word: '@settings.deleteWordValue' }) })
  }
  await assertCurrentPassword(account, password, 'password')
  await deleteMemberWithNotice(account, false)
  await recordAudit({ ...actor, actorId: null }, 'account_self_deleted', { type: 'user', id: account.id }, { username: account.username })
}
