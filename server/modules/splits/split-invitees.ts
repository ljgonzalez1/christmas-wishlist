import { createDeferredMessage } from '#shared/i18n/deferred-messages'
import { isPublicId } from '#shared/text/identifiers'
import { getDatabase } from '#server/core/database/connection'
import { ValidationError } from '#server/core/errors/app-errors'
import { findAccountByPublicId } from '../accounts/account-repository'
import type { Account } from '../accounts/account-types'

/** A registered person invited to share a gift (the e-mail, if any, is only used by the server to write to them). */
export interface ResolvedInvitee {
  account: Account | null
  email: string | null
}

/** Who may not be invited: the person inviting and the gift's owner (it would spoil the surprise). */
export interface InvitationParties {
  inviterId: string
  ownerId: string
}

function rejectInvitee(messageKey: 'errors.personMissing' | 'errors.inviteSelf' | 'errors.inviteOwner'): never {
  throw new ValidationError({ invitee: createDeferredMessage(messageKey) })
}

function isActiveMember(account: Account | null): account is Account {
  return account !== null && account.role === 'user' && account.status === 'active'
}

async function resolveByPublicId(publicId: string): Promise<ResolvedInvitee> {
  const account = await findAccountByPublicId(getDatabase(), publicId)
  if (!isActiveMember(account)) rejectInvitee('errors.personMissing')
  return { account, email: account.email }
}

async function resolveInvitee(handle: string, parties: InvitationParties): Promise<ResolvedInvitee> {
  if (!isPublicId(handle)) rejectInvitee('errors.personMissing')
  const invitee = await resolveByPublicId(handle)
  if (invitee.account?.id === parties.inviterId) rejectInvitee('errors.inviteSelf')
  if (invitee.account?.id === parties.ownerId) rejectInvitee('errors.inviteOwner')
  return invitee
}

function isSameInvitee(left: ResolvedInvitee, right: ResolvedInvitee): boolean {
  return (left.account !== null && left.account.id === right.account?.id) || (left.email !== null && left.email === right.email)
}

/** Every handle is resolved before anything is stored: one problem rejects the whole request. */
export async function resolveInvitees(handles: string[], parties: InvitationParties): Promise<ResolvedInvitee[]> {
  const invitees: ResolvedInvitee[] = []
  for (const handle of new Set(handles)) {
    const invitee = await resolveInvitee(handle, parties)
    if (!invitees.some(existing => isSameInvitee(existing, invitee))) invitees.push(invitee)
  }
  return invitees
}
