import type { ImageUpload } from '~/services/api/multipart-body'
import { readFailureMessage } from '~/utils/failure-message'
import { useI18n } from './i18n'
import { useProfileService } from './services'
import { useSessionState } from './session-state'
import { useToast } from './toast'

/** Replaces or removes one's own photo; the session shows the new one at once. */
export function useOwnAvatar() {
  const profileService = useProfileService()
  const session = useSessionState()
  const toast = useToast()
  const { translate } = useI18n()

  async function changeOwnAvatar(upload: ImageUpload | null): Promise<void> {
    try {
      const avatarUrl = upload ? (await profileService.replaceAvatar(upload)).avatarUrl : null
      if (!upload) await profileService.removeAvatar()
      const current = session.value.user
      if (current) session.value = { ...session.value, user: { ...current, avatarUrl } }
      toast.showSuccess(upload ? translate('avatar.updated') : translate('avatar.removed'))
    }
    catch (error) {
      toast.showError(readFailureMessage(error, translate('common.unknownError')))
    }
  }

  return { changeOwnAvatar }
}
