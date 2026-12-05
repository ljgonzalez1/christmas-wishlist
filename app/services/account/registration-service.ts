import type { RegistrationStarted, RegistrationTicket, UsernameAvailability } from '#shared/contracts/account'
import type { InvitationTicket } from '#shared/contracts/invitations'
import type { ActionResult } from '#shared/contracts/common'
import type { z } from '#shared/validation/primitives'
import type { registrationCompleteSchema, registrationStartSchema, registrationVerifySchema, usernameAvailabilitySchema } from '#shared/validation/auth'
import type { ApiClient } from '../api/api-client'
import { buildMultipartBody, type ImageUpload } from '../api/multipart-body'

export type RegistrationStartRequest = z.input<typeof registrationStartSchema>
export type RegistrationVerifyRequest = z.input<typeof registrationVerifySchema>
export type RegistrationCompleteRequest = z.input<typeof registrationCompleteSchema>
export type UsernameAvailabilityRequest = z.input<typeof usernameAvailabilitySchema>

/** Signing up: e-mail → code (or link) → profile and password → optional details. */
export interface RegistrationService {
  startRegistration(request: RegistrationStartRequest): Promise<RegistrationStarted>
  verifyRegistrationEmail(request: RegistrationVerifyRequest): Promise<RegistrationTicket>
  checkUsernameAvailability(request: UsernameAvailabilityRequest): Promise<UsernameAvailability>
  completeRegistration(request: RegistrationCompleteRequest, avatar: ImageUpload | null): Promise<ActionResult>
  /** 16.9.0: the invitation link's token (sent in the body): the address is proven, the sign-up goes on */
  openInvitation(token: string): Promise<InvitationTicket>
}

export function createRegistrationService(api: ApiClient): RegistrationService {
  return {
    startRegistration: request => api.post<RegistrationStarted>('/auth/register/start', request),
    verifyRegistrationEmail: request => api.post<RegistrationTicket>('/auth/register/verify', request),
    checkUsernameAvailability: request => api.post<UsernameAvailability>('/auth/register/username', request),
    completeRegistration: (request, avatar) => api.post<ActionResult>('/auth/register/complete', buildMultipartBody(request, 'avatar', avatar)),
    openInvitation: token => api.post<InvitationTicket>('/auth/register/invitation', { token }),
  }
}
