import type { OwnAccount } from '#shared/contracts/account'
import { useFormErrors } from './form-errors'
import { useI18n } from './i18n'
import { useNewPasswordFields } from './new-password-fields'
import { useCredentialService } from './services'
import { useSession } from './session'

/**
 * Change one's password: with an e-mail the change waits for the e-mailed confirmation; without one it applies
 * at once and every session closes (this browser leaves too).
 */
export function usePasswordChangeForm(account: OwnAccount) {
  const credentialService = useCredentialService()
  const { leaveSession } = useSession()
  const { translate } = useI18n()
  const errors = useFormErrors()
  const newPassword = useNewPasswordFields(() => account.email)
  const currentPassword = ref('')
  const resultMessage = ref('')
  const isBusy = ref(false)

  async function submitPasswordChange(): Promise<void> {
    errors.clearErrors()
    resultMessage.value = ''
    const problems = newPassword.findPasswordProblems()
    if (!currentPassword.value) problems.currentPassword = translate('validation.required')
    errors.fieldErrors.value = problems
    if (Object.keys(problems).length > 0) return
    isBusy.value = true
    try {
      const result = await credentialService.changePassword({ currentPassword: currentPassword.value, password: newPassword.password.value, passwordConfirm: newPassword.passwordConfirm.value })
      if (result.signedOut) return await leaveSession('credentialsChanged')
      resultMessage.value = result.message
      currentPassword.value = ''
      newPassword.clearPasswordFields()
    }
    catch (error) {
      errors.showFailure(error)
    }
    finally {
      isBusy.value = false
    }
  }

  return { currentPassword, newPassword, resultMessage, errors, isBusy, submitPasswordChange }
}
