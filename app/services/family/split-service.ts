import type { ActionResult, ItemList } from '#shared/contracts/common'
import type { Gift, SplitAnswerResult } from '#shared/contracts/gift'
import type { PendingSplitInvitation, SplitInvitationView } from '#shared/contracts/split'
import type { z } from '#shared/validation/primitives'
import type { splitAppResponseSchema, splitInvitationSchema, splitResponseSchema } from '#shared/validation/split'
import type { ApiClient } from '../api/api-client'

export type SplitInvitationRequest = z.input<typeof splitInvitationSchema>
export type SplitAnswer = z.input<typeof splitAppResponseSchema>
export type SplitLinkAnswer = z.input<typeof splitResponseSchema>

/** Sharing a reserved gift: invitations sent by the reserver, answers from the app or from the e-mailed link. */
export interface SplitService {
  inviteToSplit(giftId: string, request: SplitInvitationRequest): Promise<Gift>
  cancelInvitation(giftId: string, invitationId: string): Promise<ActionResult>
  updateOwnShare(giftId: string, shareBasisPoints: number): Promise<Gift>
  listPendingInvitations(): Promise<ItemList<PendingSplitInvitation>>
  answerInvitation(invitationId: string, answer: SplitAnswer): Promise<SplitAnswerResult>
  viewInvitationByLink(token: string): Promise<SplitInvitationView>
  answerInvitationByLink(answer: SplitLinkAnswer): Promise<ActionResult>
}

function buildSplitPath(giftId: string, suffix = ''): string {
  return `/gifts/${encodeURIComponent(giftId)}/split${suffix}`
}

export function createSplitService(api: ApiClient): SplitService {
  return {
    inviteToSplit: (giftId, request) => api.post<Gift>(buildSplitPath(giftId), request),
    cancelInvitation: (giftId, invitationId) => api.delete<ActionResult>(buildSplitPath(giftId, `/${encodeURIComponent(invitationId)}`)),
    updateOwnShare: (giftId, shareBasisPoints) => api.patch<Gift>(buildSplitPath(giftId, '/share'), { shareBasisPoints }),
    listPendingInvitations: () => api.get<ItemList<PendingSplitInvitation>>('/split/pending'),
    answerInvitation: (invitationId, answer) => api.post<SplitAnswerResult>(`/split/${encodeURIComponent(invitationId)}/respond`, answer),
    viewInvitationByLink: token => api.post<SplitInvitationView>('/split/view', { token }),
    answerInvitationByLink: answer => api.post<ActionResult>('/split/respond', answer),
  }
}
