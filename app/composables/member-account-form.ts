import type { Ref } from 'vue'
import type { AdminAccountView } from '#shared/contracts/admin'
import type { PasswordDecision } from '#shared/password/evaluation-types'
import type { LocaleCode } from '#shared/i18n/locale-codes'
import { accountUpdateSchema } from '#shared/validation/admin-accounts'
import type { ImageUpload } from '~/services/api/multipart-body'
import { readFailureMessage } from '~/utils/failure-message'
import { useSchemaForm } from './schema-form'
import { useI18n } from './i18n'
import { usePasswordPrecheck } from './password-strength'
import { readProfileDetails } from './profile-details'
import { useAdminMemberService } from './services'
import { useToast } from './toast'

export interface MemberAccountValues {
  givenNames: string
  familyNames: string
  nickname: string
  email: string
  locale: LocaleCode | null
  /** Only while the account has no e-mail (otherwise the member resets it by e-mail) */
  password: string
  mustChangePassword: boolean
  adminNotes: string
}

const convertEmptyToNull = (text: string): string | null => text.trim() || null

function readMemberAccountValues(member: AdminAccountView): MemberAccountValues {
  return {
    givenNames: member.givenNames, familyNames: member.familyNames, nickname: member.nickname ?? '', email: member.email ?? '', locale: member.locale,
    password: '', mustChangePassword: member.mustChangePassword, adminNotes: member.adminNotes ?? '',
  }
}

/**
 * The admin edits every field of a member except the username: name and e-mail may be emptied, the e-mail changes
 * at once, and any e-mail or password change signs the member out everywhere. A member's password always follows
 * the policy (only the admin's own may break it).
 */
export function useMemberAccountForm(member: Ref<AdminAccountView>) {
  const memberService = useAdminMemberService()
  const toast = useToast()
  const { translate } = useI18n()
  const precheckPassword = usePasswordPrecheck()
  const { errors, isSaving, submitPrepared } = useSchemaForm()
  const account = reactive(readMemberAccountValues(member.value))
  const details = reactive(readProfileDetails(member.value))
  const passwordDecision = ref<PasswordDecision | null>(null)
  const willHaveEmail = computed(() => account.email.trim().length > 0)

  function validateMemberAccount() {
    errors.clearErrors()
    const passwordToSet = account.password && !willHaveEmail.value ? account.password : undefined
    const parsed = accountUpdateSchema.safeParse({
      ...details, givenNames: account.givenNames, familyNames: account.familyNames, nickname: account.nickname, locale: account.locale, mustChangePassword: account.mustChangePassword,
      email: convertEmptyToNull(account.email), adminNotes: convertEmptyToNull(account.adminNotes), password: passwordToSet,
    })
    if (!parsed.success) {
      errors.showValidationErrors(parsed.error)
      return null
    }
    const passwordProblem = passwordToSet ? precheckPassword(passwordToSet, account.email, passwordDecision.value) : ''
    if (passwordProblem) errors.showFieldError('password', `${translate('admin.create.policy')} ${passwordProblem}`)
    return passwordProblem ? null : parsed.data
  }

  async function saveMemberAccount(): Promise<void> {
    const request = validateMemberAccount()
    if (!request) return
    await submitPrepared(async () => {
      const saved = await memberService.updateMember(member.value.id, request)
      member.value = saved.user
      account.password = ''
      toast.showSuccess(saved.signedOut ? translate('admin.userEdit.savedLoggedOut') : translate('admin.userEdit.saved'))
    })
  }

  async function changeMemberAvatar(upload: ImageUpload | null): Promise<void> {
    try {
      member.value = upload ? await memberService.replaceMemberAvatar(member.value.id, upload) : await memberService.removeMemberAvatar(member.value.id)
      toast.showSuccess(upload ? translate('avatar.updated') : translate('avatar.removed'))
    }
    catch (error) {
      toast.showError(readFailureMessage(error, translate('common.unknownError')))
    }
  }

  return { account, details, passwordDecision, willHaveEmail, errors, isSaving, saveMemberAccount, changeMemberAvatar }
}
