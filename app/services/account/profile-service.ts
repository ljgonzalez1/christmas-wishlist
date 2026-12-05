import type { ActiveSession, AvatarChange, OwnAccount, PersonalDataExport } from '#shared/contracts/account'
import type { ActionResult, ItemList } from '#shared/contracts/common'
import type { DisplayPreferences } from '#shared/domain/display-preferences'
import type { z } from '#shared/validation/primitives'
import type { accountDeletionSchema } from '#shared/validation/auth'
import type { displayPreferencesSchema, profileUpdateSchema } from '#shared/validation/profile'
import type { ApiClient } from '../api/api-client'
import { buildMultipartBody, type ImageUpload } from '../api/multipart-body'

export type ProfileUpdateRequest = z.input<typeof profileUpdateSchema>
export type DisplayPreferencesRequest = z.input<typeof displayPreferencesSchema>
export type AccountDeletionRequest = z.input<typeof accountDeletionSchema>

/** The signed-in member's own account: profile, photo, devices, data export and deletion. */
export interface ProfileService {
  updateProfile(request: ProfileUpdateRequest): Promise<OwnAccount>
  replaceAvatar(avatar: ImageUpload): Promise<AvatarChange>
  removeAvatar(): Promise<ActionResult>
  saveDisplayPreferences(request: DisplayPreferencesRequest): Promise<DisplayPreferences>
  exportPersonalData(): Promise<PersonalDataExport>
  deleteOwnAccount(request: AccountDeletionRequest): Promise<ActionResult>
  listSessions(): Promise<ItemList<ActiveSession>>
  revokeSession(sessionId: string): Promise<ActionResult>
  revokeOtherSessions(): Promise<ActionResult>
}

export function createProfileService(api: ApiClient): ProfileService {
  return {
    updateProfile: request => api.patch<OwnAccount>('/me', request),
    replaceAvatar: avatar => api.put<AvatarChange>('/me/avatar', buildMultipartBody({}, 'avatar', avatar)),
    removeAvatar: () => api.delete<ActionResult>('/me/avatar'),
    saveDisplayPreferences: request => api.put<DisplayPreferences>('/me/display-preferences', request),
    exportPersonalData: () => api.get<PersonalDataExport>('/me/export'),
    deleteOwnAccount: request => api.delete<ActionResult>('/me', request),
    listSessions: () => api.get<ItemList<ActiveSession>>('/me/sessions'),
    revokeSession: sessionId => api.delete<ActionResult>(`/me/sessions/${encodeURIComponent(sessionId)}`),
    revokeOtherSessions: () => api.delete<ActionResult>('/me/sessions/others'),
  }
}
