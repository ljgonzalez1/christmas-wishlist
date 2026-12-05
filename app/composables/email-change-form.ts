import type { OwnAccount } from '#shared/contracts/account'
import { emailAdditionSchema, emailChangeSchema } from '#shared/validation/auth'
import { useFormErrors } from './form-errors'
import { useCredentialService } from './services'
import { useSession } from './session'

/**
 * Change the e-mail (password + a link to each address) or, for accounts created without one, add it with just
 * the password. Whenever the server closes every session, this browser leaves too.
 */
export function useEmailChangeForm(account: OwnAccount) {
  const credentialService = useCredentialService()
  const { leaveSession } = useSession()
  const errors = useFormErrors()
  const newEmail = ref('')
  const password = ref('')
  const resultMessage = ref('')
  const isBusy = ref(false)

  async function requestChange(): Promise<void> {
    const parsed = emailChangeSchema.safeParse({ newEmail: newEmail.value, password: password.value })
    if (!parsed.success) return errors.showValidationErrors(parsed.error)
    const result = await credentialService.requestEmailChange(parsed.data)
    if (result.signedOut) return leaveSession('credentialsChanged')
    resultMessage.value = result.message
    newEmail.value = ''
    password.value = ''
  }

  async function addFirstEmail(): Promise<void> {
    const parsed = emailAdditionSchema.safeParse({ email: newEmail.value, password: password.value })
    if (!parsed.success) return errors.showValidationErrors(parsed.error)
    await credentialService.addEmail(parsed.data)
    await leaveSession('credentialsChanged')
  }

  async function submitEmailChange(): Promise<void> {
    errors.clearErrors()
    resultMessage.value = ''
    isBusy.value = true
    try {
      if (account.email) await requestChange()
      else await addFirstEmail()
    }
    catch (error) {
      errors.showFailure(error)
    }
    finally {
      isBusy.value = false
    }
  }

  return { newEmail, password, resultMessage, errors, isBusy, submitEmailChange }
}
