import type { InvitationView } from '#shared/contracts/invitations'
import type { ApiClient } from '../api/api-client'

/** 16.9.0: the notice after signing up and the member's one invitation. */
export interface MembershipService {
  fetchExpectations(): Promise<{ pending: boolean }>
  acceptExpectations(): Promise<{ pending: false }>
  fetchInvitation(): Promise<InvitationView>
  sendInvitation(email: string): Promise<InvitationView>
}

export function createMembershipService(api: ApiClient): MembershipService {
  return {
    fetchExpectations: () => api.get<{ pending: boolean }>('/me/expectations'),
    acceptExpectations: () => api.post<{ pending: false }>('/me/expectations', {}),
    fetchInvitation: () => api.get<InvitationView>('/me/invitation'),
    sendInvitation: email => api.post<InvitationView>('/me/invitation', { email }),
  }
}
