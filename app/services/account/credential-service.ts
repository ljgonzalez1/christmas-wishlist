import type { EmailConfirmationResult } from '#shared/contracts/account'
import type { ActionResult, CredentialChangeResult } from '#shared/contracts/common'
import type { z } from '#shared/validation/primitives'
import type {
  emailAdditionSchema, emailChangeSchema, forgotPasswordSchema, passwordChangeSchema, passwordResetSchema,
} from '#shared/validation/auth'
import type { ApiClient } from '../api/api-client'

export type ForgotPasswordRequest = z.input<typeof forgotPasswordSchema>
export type PasswordResetRequest = z.input<typeof passwordResetSchema>
export type PasswordChangeRequest = z.input<typeof passwordChangeSchema>
export type EmailChangeRequest = z.input<typeof emailChangeSchema>
export type EmailAdditionRequest = z.input<typeof emailAdditionSchema>

/** Passwords and e-mail addresses: every change that applies signs the account out everywhere. */
export interface CredentialService {
  requestPasswordReset(request: ForgotPasswordRequest): Promise<ActionResult>
  resetPassword(request: PasswordResetRequest): Promise<CredentialChangeResult>
  changePassword(request: PasswordChangeRequest): Promise<CredentialChangeResult>
  confirmPasswordChange(token: string): Promise<CredentialChangeResult>
  resendPasswordLink(): Promise<ActionResult>
  requestEmailChange(request: EmailChangeRequest): Promise<CredentialChangeResult>
  addEmail(request: EmailAdditionRequest): Promise<ActionResult>
  confirmEmailChange(token: string): Promise<EmailConfirmationResult>
}

export function createCredentialService(api: ApiClient): CredentialService {
  return {
    requestPasswordReset: request => api.post<ActionResult>('/auth/forgot', request),
    resetPassword: request => api.post<CredentialChangeResult>('/auth/reset', request),
    changePassword: request => api.post<CredentialChangeResult>('/me/password', request),
    confirmPasswordChange: token => api.post<CredentialChangeResult>('/auth/password/confirm', { token }),
    resendPasswordLink: () => api.post<ActionResult>('/auth/password/resend'),
    requestEmailChange: request => api.post<CredentialChangeResult>('/me/email', request),
    addEmail: request => api.put<ActionResult>('/me/email', request),
    confirmEmailChange: token => api.post<EmailConfirmationResult>('/auth/email/confirm', { token }),
  }
}
