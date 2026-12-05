import type { OwnAccount } from '#shared/contracts/account'
import type { AdminPasswordChanged } from '#shared/contracts/admin'
import type { CredentialChangeResult } from '#shared/contracts/common'
import type { z } from '#shared/validation/primitives'
import type { adminEmailSchema, adminPasswordSchema, adminUsernameSchema } from '#shared/validation/admin-accounts'
import type { profileUpdateSchema } from '#shared/validation/profile'
import type { ApiClient } from '../api/api-client'

export type AdminProfileRequest = z.input<typeof profileUpdateSchema>
export type AdminPasswordRequest = z.input<typeof adminPasswordSchema>
export type AdminEmailRequest = z.input<typeof adminEmailSchema>
export type AdminUsernameRequest = z.input<typeof adminUsernameSchema>

/** The administrator's own account. */
export interface AdminAccountService {
  fetchOwnAccount(): Promise<OwnAccount>
  updateOwnProfile(request: AdminProfileRequest): Promise<OwnAccount>
  changeOwnPassword(request: AdminPasswordRequest): Promise<AdminPasswordChanged>
  changeOwnEmail(request: AdminEmailRequest): Promise<CredentialChangeResult>
  changeOwnUsername(request: AdminUsernameRequest): Promise<OwnAccount>
}

export function createAdminAccountService(api: ApiClient): AdminAccountService {
  return {
    fetchOwnAccount: () => api.get<OwnAccount>('/admin/account'),
    updateOwnProfile: request => api.patch<OwnAccount>('/admin/account', request),
    changeOwnPassword: request => api.put<AdminPasswordChanged>('/admin/account/password', request),
    changeOwnEmail: request => api.put<CredentialChangeResult>('/admin/account/email', request),
    changeOwnUsername: request => api.put<OwnAccount>('/admin/account/username', request),
  }
}
