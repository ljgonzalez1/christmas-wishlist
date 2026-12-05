import { createDeferredMessage } from '#shared/i18n/deferred-messages'
import { getDatabase } from '#server/core/database/connection'
import { ValidationError } from '#server/core/errors/app-errors'
import { getDisplayName } from '../accounts/account-names'
import { findAccountByPublicId } from '../accounts/account-repository'

const RECIPIENT_MAX_LENGTH = 80

/** Who an extra gift is for: a member (by id, with their name at the time) or anybody else by name. */
export interface ExtraRecipient {
  recipientUserId: string | null
  recipient: string
}

/** A member must be another active member; their name (never the username) is what the gift refers to. */
export async function resolveExtraRecipient(giverId: string, publicId: string | null, name: string | null): Promise<ExtraRecipient> {
  if (!publicId) {
    if (!name) throw new ValidationError({ recipient: createDeferredMessage('validation.recipient') })
    return { recipientUserId: null, recipient: name }
  }
  const member = await findAccountByPublicId(getDatabase(), publicId)
  if (!member || member.status !== 'active' || member.role !== 'user' || member.id === giverId) {
    throw new ValidationError({ recipientPublicId: createDeferredMessage('validation.recipientMember') })
  }
  return { recipientUserId: member.id, recipient: getDisplayName(member).slice(0, RECIPIENT_MAX_LENGTH) }
}
