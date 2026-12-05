import type { ImpersonationEnd, SessionInfo, SignInResult } from '#shared/contracts/account'
import type { OfflinePhotoList } from '#shared/contracts/media'
import type { ActionResult } from '#shared/contracts/common'
import type { z } from '#shared/validation/primitives'
import type { loginSchema } from '#shared/validation/auth'
import type { ApiClient } from '../api/api-client'

export type SignInRequest = z.input<typeof loginSchema>

export interface SessionService {
  fetchSession(): Promise<SessionInfo>
  /** 16.11.1: an open page of a session without "keep me signed in" is still there (reaches the server in maintenance too) */
  keepAlive(): Promise<{ active: boolean }>
  signIn(request: SignInRequest): Promise<SignInResult>
  signOut(): Promise<ActionResult>
  /** 16.11.1: every session of the account, this one included (the profile's button) */
  signOutEverywhere(): Promise<ActionResult>
  endImpersonation(): Promise<ImpersonationEnd>
  /** A one-minute token to hand the current session over to the page's own host (see utils/session-handoff) */
  requestHandoff(): Promise<{ token: string | null }>
  /** Every photo this person may see, in every size, for the device to keep (see plugins/11.offline-photos) */
  fetchOfflinePhotos(): Promise<OfflinePhotoList>
}

export function createSessionService(api: ApiClient): SessionService {
  return {
    fetchSession: () => api.get<SessionInfo>('/auth/session'),
    keepAlive: () => api.post<{ active: boolean }>('/auth/keepalive'),
    signIn: request => api.post<SignInResult>('/auth/login', request),
    signOut: () => api.post<ActionResult>('/auth/logout'),
    signOutEverywhere: () => api.delete<ActionResult>('/me/sessions/all'),
    endImpersonation: () => api.delete<ImpersonationEnd>('/auth/impersonation'),
    requestHandoff: () => api.post<{ token: string | null }>('/auth/handoff'),
    fetchOfflinePhotos: () => api.get<OfflinePhotoList>('/me/offline-photos'),
  }
}
