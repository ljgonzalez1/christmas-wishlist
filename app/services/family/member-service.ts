import type { FamilyMember, OwnAccount } from '#shared/contracts/account'
import type { ItemList } from '#shared/contracts/common'
import type { MemberPage } from '#shared/contracts/gift'
import type { ApiClient } from '../api/api-client'

/** A member page shows another member, or the viewer's own account when it is theirs. */
export type MemberPageView = MemberPage<FamilyMember | OwnAccount>

export interface MemberService {
  listFamily(): Promise<ItemList<FamilyMember>>
  fetchMemberPage(publicId: string): Promise<MemberPageView>
}

export function createMemberService(api: ApiClient): MemberService {
  return {
    listFamily: () => api.get<ItemList<FamilyMember>>('/members'),
    fetchMemberPage: publicId => api.get<MemberPageView>(`/members/${encodeURIComponent(publicId)}`),
  }
}
