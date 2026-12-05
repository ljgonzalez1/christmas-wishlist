import type { AdminPasswordPolicyView, PasswordTestResult } from '#shared/contracts/password'
import type { z } from '#shared/validation/primitives'
import type { passwordTestSchema } from '#shared/validation/password-policy'
import type { ChangeSet } from '~/utils/object-diff'
import type { ApiClient } from '../api/api-client'
import { buildFileBody } from '../api/multipart-body'

export type PasswordTestRequest = z.input<typeof passwordTestSchema>

/** Administration → Passwords: members' policy, the tester and the custom dictionary (.txt). */
export interface AdminPasswordService {
  fetchPolicy(): Promise<AdminPasswordPolicyView>
  /** Only the changed fields (the server merges and validates the whole policy) */
  changePolicy(changes: ChangeSet): Promise<AdminPasswordPolicyView>
  resetPolicy(): Promise<AdminPasswordPolicyView>
  testPassword(request: PasswordTestRequest): Promise<PasswordTestResult>
  uploadCustomDictionary(file: File): Promise<AdminPasswordPolicyView>
  removeCustomDictionary(): Promise<AdminPasswordPolicyView>
}

export function createAdminPasswordService(api: ApiClient): AdminPasswordService {
  return {
    fetchPolicy: () => api.get<AdminPasswordPolicyView>('/admin/password-policy'),
    changePolicy: changes => api.patch<AdminPasswordPolicyView>('/admin/password-policy', changes),
    resetPolicy: () => api.delete<AdminPasswordPolicyView>('/admin/password-policy'),
    testPassword: request => api.post<PasswordTestResult>('/admin/password-policy/test', request),
    uploadCustomDictionary: file => api.put<AdminPasswordPolicyView>('/admin/password-dictionary', buildFileBody('file', file)),
    removeCustomDictionary: () => api.delete<AdminPasswordPolicyView>('/admin/password-dictionary'),
  }
}
