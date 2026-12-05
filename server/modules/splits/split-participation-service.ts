import { getDatabase } from '#server/core/database/connection'
import { NotFoundError } from '#server/core/errors/app-errors'
import type { AuditActor } from '../audit/audit-actions'
import { recordAudit } from '../audit/audit-service'
import { lockGift } from '../gifts/gift-repository'
import { assertShareFits } from './split-response-service'
import { cancelInvitation, findAcceptedParticipationId, isInvitationCancellableBy, sumAcceptedShares, updateShare } from './split-repository'

/**
 * The person who reserved cancels an invitation, or an invitee leaves the gift. Other people's invitations get
 * the same "not found" answer, so their existence is never confirmed.
 */
export async function withdrawInvitation(userId: string, giftId: string, invitationId: string, actor: AuditActor): Promise<void> {
  if (!(await isInvitationCancellableBy(getDatabase(), giftId, invitationId, userId))) throw new NotFoundError('errors.inviteNotFound')
  await cancelInvitation(getDatabase(), invitationId)
  await recordAudit(actor, 'split_cancelled', { type: 'gift', id: giftId })
}

/** An accepted participant changes the share they cover (never above what is free). */
export async function changeOwnShare(userId: string, giftId: string, shareBasisPoints: number, actor: AuditActor): Promise<void> {
  await getDatabase().begin(async (transaction) => {
    await lockGift(transaction, giftId)
    const participationId = await findAcceptedParticipationId(transaction, giftId, userId)
    if (!participationId) throw new NotFoundError()
    assertShareFits(shareBasisPoints, await sumAcceptedShares(transaction, giftId, participationId))
    await updateShare(transaction, participationId, shareBasisPoints)
  })
  await recordAudit(actor, 'split_share_changed', { type: 'gift', id: giftId }, { shareBasisPoints })
}
