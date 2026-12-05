import { TUNING } from '#shared/config/tuning'
import type { InvitationTicket, InvitationView } from '#shared/contracts/invitations'
import { createDeferredMessage } from '#shared/i18n/deferred-messages'
import { getDatabase } from '#server/core/database/connection'
import { ConflictError, NotFoundError, UpstreamError, ValidationError } from '#server/core/errors/app-errors'
import { isUniqueViolation } from '#server/core/errors/database-errors'
import { signPurposeToken } from '#server/core/security/purpose-token'
import { createRandomToken, hashToken } from '#server/core/security/tokens'
import { getDisplayName } from '../accounts/account-names'
import { findAccountByEmail, findAccountById } from '../accounts/account-repository'
import type { Account } from '../accounts/account-types'
import type { AuditActor } from '../audit/audit-actions'
import { recordAudit } from '../audit/audit-service'
import { buildAddressRecipient, selectMailLocale } from '../mail/mail-recipients'
import { sendMailWithOutcome } from '../mail/mail-sender'
import { buildInvitationMail } from '../mail/messages/member-mails'
import { insertVerification, markVerified } from '../registration/verification-repository'
import {
  findLatestInvitation, findOpenGrantForUpdate, findUsableInvitation, insertGrant, markSent, revokeOpenInvitations, unmarkSent, type InvitationRecord,
} from './invitation-repository'

/**
 * Invitations (16.9.0): the admin allows a member to invite ONE person; the member writes that person's address once
 * and an e-mail goes with a link (valid 14 days, once; only its hash is kept). Whoever opens it creates an account
 * that is active at once (the address is proven by the link itself), even when sign-up is closed or needs approval.
 */
export const INVITATION_DAYS = 14
const REGISTRATION_TICKET_SECONDS = TUNING.registration.REGISTRATION_TICKET_SECONDS

function describeState(record: InvitationRecord | null): InvitationView['state'] {
  if (!record) return 'none'
  if (record.acceptedAt) return 'accepted'
  if (record.revokedAt) return 'revoked'
  if (!record.sentAt) return 'available'
  return record.expiresAt && record.expiresAt.getTime() > Date.now() ? 'sent' : 'expired'
}

export function describeInvitation(record: InvitationRecord | null): InvitationView {
  return {
    state: describeState(record), email: record?.email ?? null, sentAt: record?.sentAt?.toISOString() ?? null,
    expiresAt: record?.expiresAt?.toISOString() ?? null, acceptedAt: record?.acceptedAt?.toISOString() ?? null, acceptedUsername: record?.acceptedUsername ?? null,
  }
}

export async function getInvitationView(memberId: string): Promise<InvitationView> {
  return describeInvitation(await findLatestInvitation(getDatabase(), memberId))
}

/** The admin allows one invitation (one at a time; a used or ended one may be followed by another). */
export async function grantInvitation(memberId: string, actor: AuditActor & { actorId: string }): Promise<InvitationView> {
  const member = await findAccountById(getDatabase(), memberId)
  if (!member || member.role !== 'user' || member.status !== 'active') throw new NotFoundError('errors.userNotFound')
  try {
    await insertGrant(getDatabase(), crypto.randomUUID(), memberId, actor.actorId)
  }
  catch (error) {
    if (isUniqueViolation(error)) throw new ConflictError('errors.invitationWaiting')
    throw error
  }
  await recordAudit(actor, 'invitation_granted', { type: 'user', id: memberId })
  return await getInvitationView(memberId)
}

/** The admin takes back a permission not used yet, or a sent invitation nobody accepted (its link stops working). */
export async function revokeInvitation(memberId: string, actor: AuditActor): Promise<InvitationView> {
  const ended = await revokeOpenInvitations(getDatabase(), memberId)
  if (ended) await recordAudit(actor, 'invitation_revoked', { type: 'user', id: memberId })
  return await getInvitationView(memberId)
}

/** The member's one e-mail. The permission is spent only once the e-mail left. */
export async function sendInvitation(member: Account, email: string, actor: AuditActor): Promise<InvitationView> {
  if (await findAccountByEmail(getDatabase(), email)) throw new ValidationError({ email: createDeferredMessage('errors.invitationEmailTaken') })
  const token = createRandomToken()
  const grantId = await getDatabase().begin(async (transaction) => {
    const grant = await findOpenGrantForUpdate(transaction, member.id)
    if (!grant) throw new ConflictError('errors.invitationNone')
    await markSent(transaction, grant.id, email, hashToken(token), INVITATION_DAYS)
    return grant.id
  })
  const recipient = buildAddressRecipient(email, null, selectMailLocale(member))
  const delivery = await sendMailWithOutcome(buildInvitationMail(recipient, getDisplayName(member), token, INVITATION_DAYS))
  if (delivery.status !== 'sent' && delivery.status !== 'logged') {
    await unmarkSent(getDatabase(), grantId)
    throw new UpstreamError('errors.mailFailed')
  }
  await recordAudit(actor, 'invitation_sent', { type: 'user', id: member.id })
  return await getInvitationView(member.id)
}

/**
 * The link was opened: the address is proven, so the sign-up goes straight to the person's details (the ticket names
 * the invitation, which the last step uses once).
 */
export async function openInvitation(token: string): Promise<InvitationTicket> {
  const invitation = await findUsableInvitation(getDatabase(), { tokenHash: hashToken(token) })
  if (!invitation?.email) throw new NotFoundError('errors.invitationInvalid')
  if (await findAccountByEmail(getDatabase(), invitation.email)) throw new ConflictError('errors.invitationEmailTaken')
  const verificationId = crypto.randomUUID()
  await getDatabase().begin(async (transaction) => {
    await insertVerification(transaction, {
      id: verificationId, email: invitation.email!, codeHash: hashToken(createRandomToken()), tokenHash: hashToken(createRandomToken()),
      instanceId: null, locale: null, lifetimeMinutes: REGISTRATION_TICKET_SECONDS / 60, proven: true,
    })
    await markVerified(transaction, verificationId)
  })
  const registrationToken = await signPurposeToken('registration', { email: invitation.email, verificationId, invitationId: invitation.id }, REGISTRATION_TICKET_SECONDS)
  const inviterName = getDisplayName({ publicId: invitation.inviterPublicId, name: invitation.inviterName, nickname: invitation.inviterNickname })
  return { email: invitation.email, registrationToken, inviterName }
}
