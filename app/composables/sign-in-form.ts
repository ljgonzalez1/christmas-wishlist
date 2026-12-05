import { loginSchema } from '#shared/validation/auth'
import { isApiError } from '~/services/api/api-error'
import { useI18n } from './i18n'
import { useSessionService } from './services'
import { useSignInLanding } from './sign-in-landing'

export interface SignInValues {
  login: string
  password: string
  /** "Remember me on this device": off unless ticked (then the session survives closing the browser) */
  remember: boolean
}

/** The sign-in form: the session is applied at once from the answer, so the next page already sees it. */
export function useSignInForm() {
  const sessionService = useSessionService()
  const { enterAfterSignIn } = useSignInLanding()
  const { translate, translateMessage } = useI18n()
  const values = reactive<SignInValues>({ login: '', password: '', remember: false })
  const errorMessage = ref('')
  const maintenanceMessage = ref('')
  const isBusy = ref(false)

  function showSignInFailure(error: unknown): void {
    errorMessage.value = isApiError(error) ? error.message : translate('common.unknownError')
    const detail = isApiError(error) && error.hasDetail('maintenance') ? error.details.maintenanceMessage : null
    maintenanceMessage.value = typeof detail === 'string' ? translateMessage(detail) : ''
  }

  function clearSignInFailure(): void {
    errorMessage.value = ''
    maintenanceMessage.value = ''
  }

  async function submitSignIn(): Promise<void> {
    clearSignInFailure()
    const parsed = loginSchema.safeParse({ ...values })
    if (!parsed.success) {
      errorMessage.value = translate('auth.loginMissing')
      return
    }
    isBusy.value = true
    try {
      await enterAfterSignIn(await sessionService.signIn(parsed.data))
    }
    catch (error) {
      showSignInFailure(error)
    }
    finally {
      isBusy.value = false
    }
  }

  return { values, errorMessage, maintenanceMessage, isBusy, submitSignIn, showSignInFailure, clearSignInFailure }
}
