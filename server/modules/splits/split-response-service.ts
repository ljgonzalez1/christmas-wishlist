import { convertBasisPointsToPercent, FULL_SHARE_BP } from '#shared/domain/split-shares'
import { createDeferredMessage } from '#shared/i18n/deferred-messages'
import { sanitizeText } from '#shared/text/sanitize-text'
import { getDatabase } from '#server/core/database/connection'
import { ConflictError, ValidationError } from '#server/core/errors/app-errors'
import { findAccountById } from '../accounts/account-repository'
import { lockGift } from '../gifts/gift-repository'
import type { AuditActor } from '../audit/audit-actions'
import { recordAudit } from '../audit/audit-service'
import { buildAccountRecipient } from '../mail/mail-recipients'
import { queueMail } from '../mail/mail-sender'
import { buildSplitResponseMail } from '../mail/messages/gift-mails'
import { markInvitationNotificationRead } from '../notifications/notification-repository'
import {
  findInvitation, isInvitationAnswerable, linkInviteeAccount, recordAnswer, sumAcceptedShares, type InvitationLocator, type InvitationRecord,
} from './split-repository'

export type SplitAction = 'accept' | 'reject'

export interface SplitAnswer {
  action: SplitAction
  shareBasisPoints: number | null
}

/** @throws ValidationError when the share is missing or more than what is still free. */
export function assertShareFits(shareBasisPoints: number | null, acceptedByOthers: number): asserts shareBasisPoints is number {
  if (shareBasisPoints === null || shareBasisPoints < 1) {
    throw new ValidationError({ shareBasisPoints: createDeferredMessage('validation.percent') })
  }
  const remaining = FULL_SHARE_BP - acceptedByOthers
  if (shareBasisPoints > remaining) {
    throw new ValidationError({ shareBasisPoints: createDeferredMessage('errors.splitOver100', { left: convertBasisPointsToPercent(remaining) }) })
  }
}

/** The gift row is locked first, so two people accepting at once can never exceed 100 %. */
async function recordInvitationAnswer(locator: InvitationLocator, answer: SplitAnswer): Promise<InvitationRecord> {
  return await getDatabase().begin(async (transaction) => {
    const invitation = await findInvitation(transaction, locator)
    if (!invitation) throw new ConflictError('errors.inviteClosed')
    await lockGift(transaction, invitation.giftId)
    const isAccepted = answer.action === 'accept'
    if (isAccepted) assertShareFits(answer.shareBasisPoints, await sumAcceptedShares(transaction, invitation.giftId, invitation.id))
    if (!(await isInvitationAnswerable(transaction, invitation.id))) throw new ConflictError('errors.inviteClosed')
    await recordAnswer(transaction, invitation.id, isAccepted ? 'accepted' : 'rejected', isAccepted ? answer.shareBasisPoints : null)
    await linkInviteeAccount(transaction, invitation.id)
    await markInvitationNotificationRead(transaction, invitation.id)
    return invitation
  })
}

async function tellInviter(invitation: InvitationRecord, isAccepted: boolean): Promise<void> {
  const inviter = await findAccountById(getDatabase(), invitation.inviterId)
  if (!inviter) return
  const inviteeName = sanitizeText(invitation.inviteeName) || invitation.inviteeEmail?.split('@')[0] || '?'
  queueMail(buildSplitResponseMail(buildAccountRecipient(inviter), inviteeName, invitation.giftName, isAccepted))
}

/** Accept (choosing a share) or decline, from the e-mailed link or the app. */
export async function answerInvitation(locator: InvitationLocator, answer: SplitAnswer, ip: string | null): Promise<void> {
  const invitation = await recordInvitationAnswer(locator, answer)
  const isAccepted = answer.action === 'accept'
  await tellInviter(invitation, isAccepted)
  const actor: AuditActor = { actorId: invitation.inviteeUserId, impersonatorId: null, ip }
  const details = isAccepted ? { shareBasisPoints: answer.shareBasisPoints } : null
  await recordAudit(actor, isAccepted ? 'split_accepted' : 'split_rejected', { type: 'split', id: invitation.id }, details)
}
