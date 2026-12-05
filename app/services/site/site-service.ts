import type { PasswordPolicyInfo } from '#shared/contracts/password'
import type { PublicSettings } from '#shared/contracts/settings'
import type { ApiClient } from '../api/api-client'

/** What anybody may read: site settings (with live health and deployment id) and the password policy. */
export interface SiteService {
  fetchSiteSettings(): Promise<PublicSettings>
  fetchPasswordPolicy(): Promise<PasswordPolicyInfo>
}

export function createSiteService(api: ApiClient): SiteService {
  return {
    fetchSiteSettings: () => api.get<PublicSettings>('/settings'),
    fetchPasswordPolicy: () => api.get<PasswordPolicyInfo>('/password/policy'),
  }
}
