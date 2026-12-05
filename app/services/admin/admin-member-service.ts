import type { ImpersonationStart } from '#shared/contracts/account'
import type { AdminAccountView, MemberAccountSaved, MemberActionResult } from '#shared/contracts/admin'
import type { ActionResult, ItemList } from '#shared/contracts/common'
import type { z } from '#shared/validation/primitives'
import type { accountActionSchema, accountCreateSchema, accountListQuerySchema, accountUpdateSchema } from '#shared/validation/admin-accounts'
import type { ApiClient } from '../api/api-client'
import { buildMultipartBody, type ImageUpload } from '../api/multipart-body'

export type MemberSearch = z.input<typeof accountListQuerySchema>
export type MemberCreateRequest = z.input<typeof accountCreateSchema>
export type MemberUpdateRequest = z.input<typeof accountUpdateSchema>
export type MemberActionRequest = z.input<typeof accountActionSchema>

/** Administration → Members: requests, accounts, actions and impersonation. */
export interface AdminMemberService {
  listMembers(search: MemberSearch): Promise<ItemList<AdminAccountView>>
  fetchMember(memberId: string): Promise<AdminAccountView>
  createMember(request: MemberCreateRequest): Promise<AdminAccountView>
  updateMember(memberId: string, request: MemberUpdateRequest): Promise<MemberAccountSaved>
  deleteMember(memberId: string): Promise<ActionResult>
  applyMemberAction(memberId: string, request: MemberActionRequest): Promise<MemberActionResult>
  replaceMemberAvatar(memberId: string, avatar: ImageUpload): Promise<AdminAccountView>
  removeMemberAvatar(memberId: string): Promise<AdminAccountView>
  impersonateMember(memberId: string): Promise<ImpersonationStart>
}

function buildMemberPath(memberId: string, suffix = ''): string {
  return `/admin/users/${encodeURIComponent(memberId)}${suffix}`
}

export function createAdminMemberService(api: ApiClient): AdminMemberService {
  return {
    listMembers: search => api.get<ItemList<AdminAccountView>>('/admin/users', { ...search }),
    fetchMember: memberId => api.get<AdminAccountView>(buildMemberPath(memberId)),
    createMember: request => api.post<AdminAccountView>('/admin/users', request),
    updateMember: (memberId, request) => api.patch<MemberAccountSaved>(buildMemberPath(memberId), request),
    deleteMember: memberId => api.delete<ActionResult>(buildMemberPath(memberId)),
    applyMemberAction: (memberId, request) => api.post<MemberActionResult>(buildMemberPath(memberId, '/action'), request),
    replaceMemberAvatar: (memberId, avatar) => api.put<AdminAccountView>(buildMemberPath(memberId, '/avatar'), buildMultipartBody({}, 'avatar', avatar)),
    removeMemberAvatar: memberId => api.delete<AdminAccountView>(buildMemberPath(memberId, '/avatar')),
    impersonateMember: memberId => api.post<ImpersonationStart>(buildMemberPath(memberId, '/impersonate')),
  }
}
