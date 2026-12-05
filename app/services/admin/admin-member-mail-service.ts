import type { InvitationView } from '#shared/contracts/invitations'
import type { AdminMailOverview, AdminMailSent } from '#shared/contracts/member-mails'
import type { AdminMailInput } from '#shared/validation/member-mails'
import type { ApiClient } from '../api/api-client'

/** 16.9.0: the admin's own e-mails to members (each one within their own count) and members' invitations. */
export interface AdminMemberMailService {
  fetchOverview(): Promise<AdminMailOverview>
  sendMail(input: AdminMailInput): Promise<AdminMailSent>
  fetchInvitation(memberId: string): Promise<InvitationView>
  grantInvitation(memberId: string): Promise<InvitationView>
  revokeInvitation(memberId: string): Promise<InvitationView>
}

function buildInvitationPath(memberId: string): string {
  return `/admin/users/${encodeURIComponent(memberId)}/invitation`
}

export function createAdminMemberMailService(api: ApiClient): AdminMemberMailService {
  return {
    fetchOverview: () => api.get<AdminMailOverview>('/admin/member-mails'),
    sendMail: input => api.post<AdminMailSent>('/admin/member-mails', input),
    fetchInvitation: memberId => api.get<InvitationView>(buildInvitationPath(memberId)),
    grantInvitation: memberId => api.post<InvitationView>(buildInvitationPath(memberId), {}),
    revokeInvitation: memberId => api.delete<InvitationView>(buildInvitationPath(memberId)),
  }
}
