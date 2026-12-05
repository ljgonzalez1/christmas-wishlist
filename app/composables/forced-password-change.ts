import { useFormErrors } from './form-errors'
import { useNewPasswordFields } from './new-password-fields'
import { useCredentialService } from './services'
import { useSession } from './session'
import { useI18n } from './i18n'
import { useToast } from './toast'

/**
 * The admin requires a new password. With an e-mail the person uses the e-mailed link (it can be re-sent);
 * without one (accounts the admin created) they change it right here, and every device signs out afterwards.
 */
export function useForcedPasswordChange() {
  const credentialService = useCredentialService()
  const { account, leaveSession } = useSession()
  const toast = useToast()
  const { translate } = useI18n()
  const errors = useFormErrors()
  const newPassword = useNewPasswordFields(() => account.value?.email)
  const currentPassword = ref('')
  const isBusy = ref(false)

  async function resendPasswordLink(): Promise<void> {
    isBusy.value = true
    try {
      toast.showSuccess((await credentialService.resendPasswordLink()).message)
    }
    catch (error) {
      errors.showFailure(error)
    }
    finally {
      isBusy.value = false
    }
  }

  async function changePasswordHere(): Promise<void> {
    errors.clearErrors()
    const problems = newPassword.findPasswordProblems()
    if (!currentPassword.value) problems.currentPassword = translate('validation.required')
    errors.fieldErrors.value = problems
    if (Object.keys(problems).length > 0) return
    isBusy.value = true
    try {
      await credentialService.changePassword({ currentPassword: currentPassword.value, password: newPassword.password.value, passwordConfirm: newPassword.passwordConfirm.value })
      await leaveSession('credentialsChanged')
    }
    catch (error) {
      errors.showFailure(error)
    }
    finally {
      isBusy.value = false
    }
  }

  return { account, currentPassword, newPassword, errors, isBusy, resendPasswordLink, changePasswordHere }
}
