import type { AdminAccountView } from '#shared/contracts/admin'
import type { PasswordDecision } from '#shared/password/evaluation-types'
import { generatePassword } from '#shared/password/generator'
import type { LocaleCode } from '#shared/i18n/locale-codes'
import { accountCreateSchema } from '#shared/validation/admin-accounts'
import { useSchemaForm } from './schema-form'
import { findMissingAccountFields } from '~/utils/account-requirements'
import { useI18n } from './i18n'
import { useSiteSettings } from './site-settings'
import { usePasswordPolicyInfo } from './password-policy'
import { usePasswordPrecheck } from './password-strength'
import { useAdminMemberService } from './services'
import { useToast } from './toast'

export interface MemberCreationValues {
  username: string
  password: string
  email: string
  givenNames: string
  familyNames: string
  nickname: string
  locale: LocaleCode | null
  mustChangePassword: boolean
  notifyByEmail: boolean
}

function createEmptyMemberForm(): MemberCreationValues {
  return { username: '', password: '', email: '', givenNames: '', familyNames: '', nickname: '', locale: null, mustChangePassword: true, notifyByEmail: true }
}

const convertEmptyToNull = (text: string): string | null => text.trim() || null

/**
 * The admin creates an account directly: only a free username and a password are required. A member's password
 * always follows the policy (only the admin's own may break it). E-mail and the rest may stay empty.
 */
export function useMemberCreationForm(onCreated: (account: AdminAccountView) => void) {
  const memberService = useAdminMemberService()
  const toast = useToast()
  const { translate } = useI18n()
  const settings = useSiteSettings()
  const policyInfo = usePasswordPolicyInfo()
  const precheckPassword = usePasswordPrecheck()
  const { errors, isSaving, submitPrepared } = useSchemaForm()
  const values = reactive<MemberCreationValues>(createEmptyMemberForm())
  const passwordDecision = ref<PasswordDecision | null>(null)

  function fillGeneratedPassword(): void {
    values.password = generatePassword(policyInfo.value?.policy.rules)
  }

  function validateMemberForm() {
    errors.clearErrors()
    const parsed = accountCreateSchema.safeParse({
      ...values, email: convertEmptyToNull(values.email), nickname: convertEmptyToNull(values.nickname),
    })
    const missing = findMissingAccountFields(values, settings.value.accountRequiredFields, ['phone', 'birthday', 'address', 'sizes', 'likes', 'initialBudget'], translate('validation.required'))
    if (!parsed.success || Object.keys(missing).length) {
      if (!parsed.success) errors.showValidationErrors(parsed.error)
      errors.fieldErrors.value = { ...errors.fieldErrors.value, ...missing }
      return null
    }
    const passwordProblem = precheckPassword(values.password, values.email, passwordDecision.value)
    if (passwordProblem) errors.showFieldError('password', `${translate('admin.create.policy')} ${passwordProblem}`)
    return passwordProblem ? null : parsed.data
  }

  async function submitMemberForm(): Promise<void> {
    const request = validateMemberForm()
    if (!request) return
    await submitPrepared(async () => {
      const account = await memberService.createMember(request)
      toast.showSuccess(translate('admin.create.done', { username: account.username }))
      Object.assign(values, createEmptyMemberForm())
      onCreated(account)
    })
  }

  return { values, passwordDecision, isSaving, errors, fillGeneratedPassword, submitMemberForm }
}
