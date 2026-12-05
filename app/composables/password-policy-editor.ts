import type { AdminPasswordPolicyView } from '#shared/contracts/password'
import type { PasswordPolicy } from '#shared/password/policy'
import { findRuleContradictions } from '#shared/password/rule-config'
import { passwordPolicySchema } from '#shared/validation/password-policy'
import { computeChanges } from '~/utils/object-diff'
import { loadPageData } from '~/utils/page-data'
import { readFailureMessage } from '~/utils/failure-message'
import { useConfirmDialog } from './confirm-dialog'
import { useI18n } from './i18n'
import { usePasswordPolicyLoader } from './password-policy'
import { useAdminPasswordService } from './services'
import { useToast } from './toast'

const clonePolicy = (policy: PasswordPolicy): PasswordPolicy => structuredClone(policy)

/**
 * Administration → Passwords: a DRAFT of the members' policy (the tester uses it before saving), save, back to
 * the .env values, and the custom .txt dictionary. Every change reloads the policy the forms of this tab use.
 */
export async function usePasswordPolicyEditor() {
  const passwordService = useAdminPasswordService()
  const toast = useToast()
  const { translate, translateMessage } = useI18n()
  const { requestConfirmation } = useConfirmDialog()
  const { loadPasswordPolicy } = usePasswordPolicyLoader()
  const { data: policyView } = await useAsyncData('admin-password-policy', () => loadPageData(() => passwordService.fetchPolicy()))
  const draft = ref<PasswordPolicy | null>(policyView.value ? clonePolicy(policyView.value.policy) : null)
  const isBusy = ref(false)
  const draftError = ref('')
  const isDirty = computed(() => JSON.stringify(draft.value) !== JSON.stringify(policyView.value?.policy))
  const contradictions = computed(() => (draft.value ? findRuleContradictions(draft.value.rules) : []))

  async function runPolicyCommand(command: () => Promise<AdminPasswordPolicyView>, successMessage: string): Promise<void> {
    isBusy.value = true
    try {
      policyView.value = await command()
      draft.value = clonePolicy(policyView.value.policy)
      await loadPasswordPolicy(true)
      toast.showSuccess(successMessage)
    }
    catch (error) {
      toast.showError(readFailureMessage(error, translate('common.unknownError')))
    }
    finally {
      isBusy.value = false
    }
  }

  async function savePolicyDraft(): Promise<void> {
    draftError.value = ''
    const parsed = passwordPolicySchema.safeParse(draft.value)
    if (!parsed.success) {
      draftError.value = translateMessage(parsed.error.issues[0]?.message ?? translate('errors.checkForm'))
      return
    }
    const changes = computeChanges(policyView.value?.policy ?? {}, parsed.data)
    await runPolicyCommand(() => passwordService.changePolicy(changes), translate('admin.passwords.saved'))
  }

  function resetPolicyToDefaults(): Promise<void> {
    return runPolicyCommand(() => passwordService.resetPolicy(), translate('admin.passwords.resetDone'))
  }

  function uploadCustomDictionary(file: File): Promise<void> {
    return runPolicyCommand(() => passwordService.uploadCustomDictionary(file), translate('admin.passwords.customUploaded'))
  }

  async function removeCustomDictionary(): Promise<void> {
    const isConfirmed = await requestConfirmation({ title: translate('admin.passwords.customRemoveConfirm'), confirmLabel: translate('admin.passwords.customRemove'), isDanger: true })
    if (isConfirmed) await runPolicyCommand(() => passwordService.removeCustomDictionary(), translate('admin.passwords.customRemoved'))
  }

  return { policyView, draft, isBusy, isDirty, draftError, contradictions, savePolicyDraft, resetPolicyToDefaults, uploadCustomDictionary, removeCustomDictionary }
}
