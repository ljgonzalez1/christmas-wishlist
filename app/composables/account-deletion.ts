import { accountDeletionSchema } from '#shared/validation/auth'
import { useConfirmDialog } from './confirm-dialog'
import { useFormErrors } from './form-errors'
import { useI18n } from './i18n'
import { useProfileService } from './services'
import { useSession } from './session'

/** Deleting one's own account: password, a typed word and a last confirmation. Gifts, photos and reservations go too. */
export function useAccountDeletion() {
  const profileService = useProfileService()
  const { leaveSession } = useSession()
  const { requestConfirmation } = useConfirmDialog()
  const { translate } = useI18n()
  const errors = useFormErrors()
  const password = ref('')
  const confirmationWord = ref('')

  async function deleteOwnAccount(): Promise<void> {
    errors.clearErrors()
    const parsed = accountDeletionSchema.safeParse({ password: password.value, confirm: confirmationWord.value })
    if (!parsed.success) return errors.showValidationErrors(parsed.error)
    const isConfirmed = await requestConfirmation({
      title: translate('settings.deleteConfirmTitle'), message: translate('settings.deleteConfirmMsg'), confirmLabel: translate('settings.deleteButton'), isDanger: true,
    })
    if (!isConfirmed) return
    try {
      await profileService.deleteOwnAccount(parsed.data)
      await leaveSession('accountDeleted')
    }
    catch (error) {
      errors.showFailure(error)
    }
  }

  return { password, confirmationWord, errors, deleteOwnAccount }
}
