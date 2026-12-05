import type { OwnAccount } from '#shared/contracts/account'
import { listRuleViolationMessages } from '#shared/password/rule-messages'
import { checkPasswordRules } from '#shared/password/rules'
import type { LocaleCode } from '#shared/i18n/locale-codes'
import { adminEmailSchema, adminPasswordSchema, adminUsernameSchema } from '#shared/validation/admin-accounts'
import { profileUpdateSchema } from '#shared/validation/profile'
import { useFormErrors } from './form-errors'
import { useI18n } from './i18n'
import { useLocalePreference } from './locale-preference'
import { usePasswordPolicyInfo } from './password-policy'
import { useAdminAccountService } from './services'
import { useSession } from './session'
import { useToast } from './toast'

export interface AdminProfileValues {
  givenNames: string
  familyNames: string
  nickname: string
  phone: string | null
  locale: LocaleCode | null
}

/** The admin's name, nickname, phone and regional format. */
export function useAdminProfileForm(account: OwnAccount) {
  const accountService = useAdminAccountService()
  const { session } = useSession()
  const { chooseLocale } = useLocalePreference()
  const toast = useToast()
  const { translate } = useI18n()
  const errors = useFormErrors()
  const values = reactive<AdminProfileValues>({ givenNames: account.givenNames, familyNames: account.familyNames, nickname: account.nickname ?? '', phone: account.phone, locale: account.locale })

  async function saveAdminProfile(): Promise<void> {
    errors.clearErrors()
    const parsed = profileUpdateSchema.safeParse({ ...values })
    if (!parsed.success) return errors.showValidationErrors(parsed.error)
    try {
      const updated = await accountService.updateOwnProfile(parsed.data)
      session.value = { ...session.value, user: updated }
      if (updated.locale) await chooseLocale(updated.locale)
      toast.showSuccess(translate('settings.profileSaved'))
    }
    catch (error) {
      errors.showFailure(error)
    }
  }

  return { values, errors, saveAdminProfile }
}

/** The admin's username (its login, chosen at setup): changed with the password, the session stays. */
export function useAdminUsernameForm(account: OwnAccount) {
  const accountService = useAdminAccountService()
  const { session } = useSession()
  const toast = useToast()
  const { translate } = useI18n()
  const errors = useFormErrors()
  const newUsername = ref(account.username)
  const currentPassword = ref('')

  async function saveAdminUsername(): Promise<void> {
    errors.clearErrors()
    const parsed = adminUsernameSchema.safeParse({ newUsername: newUsername.value.trim().toLowerCase(), currentPassword: currentPassword.value })
    if (!parsed.success) return errors.showValidationErrors(parsed.error)
    try {
      session.value = { ...session.value, user: await accountService.changeOwnUsername(parsed.data) }
      currentPassword.value = ''
      toast.showSuccess(translate('admin.profile.usernameChanged'))
    }
    catch (error) {
      errors.showFailure(error)
    }
  }

  return { newUsername, currentPassword, errors, saveAdminUsername }
}

/** The admin's e-mail (it may be removed: the admin never depends on e-mail). Every session closes afterwards. */
export function useAdminEmailForm() {
  const accountService = useAdminAccountService()
  const { leaveSession } = useSession()
  const errors = useFormErrors()
  const newEmail = ref('')
  const currentPassword = ref('')
  const isRemoving = ref(false)

  async function saveAdminEmail(): Promise<void> {
    errors.clearErrors()
    const parsed = adminEmailSchema.safeParse({ newEmail: isRemoving.value ? null : newEmail.value, currentPassword: currentPassword.value })
    if (!parsed.success) return errors.showValidationErrors(parsed.error)
    try {
      await accountService.changeOwnEmail(parsed.data)
      await leaveSession('credentialsChanged')
    }
    catch (error) {
      errors.showFailure(error)
    }
  }

  return { newEmail, currentPassword, isRemoving, errors, saveAdminEmail }
}

/**
 * The admin's password: any password of at least one character is accepted, but the members' rules it breaks are
 * listed as warnings while typing. Every session closes afterwards (the logs download follows the new password).
 */
export function useAdminPasswordForm(account: OwnAccount) {
  const accountService = useAdminAccountService()
  const { leaveSession } = useSession()
  const policyInfo = usePasswordPolicyInfo()
  const { translate, translateMessage } = useI18n()
  const errors = useFormErrors()
  const currentPassword = ref('')
  const password = ref('')
  const passwordConfirm = ref('')
  const ruleWarnings = computed(() => {
    if (!password.value) return []
    const result = checkPasswordRules(password.value, { email: account.email, rules: policyInfo.value?.policy.rules })
    return listRuleViolationMessages(result).map(translateMessage)
  })

  async function saveAdminPassword(): Promise<void> {
    errors.clearErrors()
    if (password.value !== passwordConfirm.value) return errors.showFieldError('passwordConfirm', translate('password.issueMismatch'))
    const parsed = adminPasswordSchema.safeParse({ currentPassword: currentPassword.value, password: password.value, passwordConfirm: passwordConfirm.value })
    if (!parsed.success) return errors.showValidationErrors(parsed.error)
    try {
      await accountService.changeOwnPassword(parsed.data)
      await leaveSession('credentialsChanged')
    }
    catch (error) {
      errors.showFailure(error)
    }
  }

  return { currentPassword, password, passwordConfirm, ruleWarnings, errors, saveAdminPassword }
}
