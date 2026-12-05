import type { PendingSplitInvitation, SplitInvitationView, SplitShareSummary } from '#shared/contracts/split'
import { computeRemainingShare } from '#shared/domain/split-shares'
import { sanitizeText } from '#shared/text/sanitize-text'
import { getDatabase } from '#server/core/database/connection'
import { NotFoundError } from '#server/core/errors/app-errors'
import { getDisplayName, getFriendlyName } from '../accounts/account-names'
import { getSiteSettings } from '../settings/site-settings-service'
import { findInvitation, listAcceptedShares, listPendingInvitationIds, type AcceptedShare, type InvitationLocator } from './split-repository'

function nameShare(share: AcceptedShare): string {
  if (share.publicId) return getFriendlyName({ publicId: share.publicId, name: share.accountName, nickname: share.nickname })
  return sanitizeText(share.inviteeName) || share.inviteeEmail?.split('@')[0] || '?'
}

function summarizeShare(share: AcceptedShare): SplitShareSummary {
  return { name: nameShare(share), shareBasisPoints: share.shareBasisPoints }
}

/** The same view whether the invitee comes from the e-mailed link or from the app. */
export async function getInvitationView(locator: InvitationLocator): Promise<PendingSplitInvitation> {
  const database = getDatabase()
  const invitation = await findInvitation(database, locator)
  if (!invitation) throw new NotFoundError('errors.inviteNotFound')
  const others = await listAcceptedShares(database, invitation.giftId, invitation.id)
  const isExpired = invitation.expiresAt.getTime() < Date.now()
  return {
    id: invitation.id,
    giftId: invitation.giftId,
    status: isExpired && invitation.status === 'pending' ? 'expired' : invitation.status,
    expired: isExpired,
    giftName: sanitizeText(invitation.giftName),
    giftPrice: invitation.giftPrice,
    ownerName: getDisplayName({ publicId: invitation.ownerPublicId, name: invitation.ownerName, nickname: invitation.ownerNickname }),
    inviterName: getFriendlyName({ publicId: invitation.inviterPublicId, name: invitation.inviterName, nickname: invitation.inviterNickname }),
    suggestedBasisPoints: invitation.suggestedBasisPoints,
    myShareBasisPoints: invitation.shareBasisPoints,
    others: others.map(summarizeShare),
    maxBasisPoints: computeRemainingShare(others.map(share => share.shareBasisPoints)),
    expiresAt: invitation.expiresAt.toISOString(),
    message: invitation.message ? sanitizeText(invitation.message, { multiline: true }) : null,
    currency: (await getSiteSettings()).currency,
  }
}

/** The invitation as seen from the e-mailed link (no internal id). */
export async function getPublicInvitationView(tokenHash: string): Promise<SplitInvitationView> {
  const { id: _invitationId, giftId: _giftId, ...view } = await getInvitationView({ tokenHash })
  return view
}

/** Invitations waiting for the member's answer (how members without e-mail receive them). */
export async function listPendingInvitations(userId: string): Promise<PendingSplitInvitation[]> {
  const invitationIds = await listPendingInvitationIds(getDatabase(), userId)
  return await Promise.all(invitationIds.map(invitationId => getInvitationView({ invitationId, userId })))
}
