import type { PasswordDecision } from '#shared/password/evaluation-types'
import { useI18n } from './i18n'
import { usePasswordPrecheck } from './password-strength'

/** "New password" + "repeat it" with the policy pre-check (the server checks again with the stored policy). */
export function useNewPasswordFields(readEmail: () => string | null | undefined) {
  const { translate } = useI18n()
  const precheckPassword = usePasswordPrecheck()
  const password = ref('')
  const passwordConfirm = ref('')
  const decision = ref<PasswordDecision | null>(null)

  /** A message per field ({} = both are fine). */
  function findPasswordProblems(): Record<string, string> {
    const problems: Record<string, string> = {}
    const policyProblem = precheckPassword(password.value, readEmail() ?? null, decision.value)
    if (policyProblem) problems.password = policyProblem
    if (password.value !== passwordConfirm.value) problems.passwordConfirm = translate('password.issueMismatch')
    return problems
  }

  function clearPasswordFields(): void {
    password.value = ''
    passwordConfirm.value = ''
    decision.value = null
  }

  return { password, passwordConfirm, decision, findPasswordProblems, clearPasswordFields }
}
