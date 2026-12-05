import { TUNING } from '#shared/config/tuning'
import type { Ref } from 'vue'
import type { PasswordDecision, PasswordEvaluation } from '#shared/password/evaluation-types'
import { createDefaultPasswordPolicy, type PasswordPolicy } from '#shared/password/policy'
import { listRuleViolationMessages } from '#shared/password/rule-messages'
import { checkPasswordRules } from '#shared/password/rules'
import { listApiBases } from '~/utils/api-bases'
import { evaluateInWorkers } from '~/utils/password/client-evaluation'
import { setWorkerApiBases } from '~/utils/password/worker-pool'
import { useI18n } from './i18n'
import { usePasswordPolicyInfo, usePasswordPolicyLoader } from './password-policy'
import { useSiteSettings } from './site-settings'

export interface PasswordStrengthOptions {
  email?: Ref<string | null | undefined>
  userInputs?: Ref<string[]>
  /** A draft policy (the admin's tester); otherwise the policy in force */
  policy?: Ref<PasswordPolicy | null>
  /** false = evaluate nothing */
  isEnabled?: Ref<boolean>
}

const EVALUATION_INTERVAL_MS = TUNING.appComposablesPasswordStrength.EVALUATION_INTERVAL_MS

/**
 * Live evaluation where a NEW password is chosen. Rules are checked instantly; the strength runs in Web Workers
 * at most once per second while typing (the latest value is always evaluated). Advisory only: the server
 * evaluates again with the stored policy.
 */
export function usePasswordStrength(password: Ref<string>, options: PasswordStrengthOptions = {}) {
  const settings = useSiteSettings()
  // The workers fetch the word lists and the Pwned ranges from the API, wherever it answers
  if (import.meta.client) setWorkerApiBases(listApiBases(settings.value.network, { host: window.location.host, origin: window.location.origin }))
  const { policyInfo, loadPasswordPolicy } = usePasswordPolicyLoader()
  const policy = computed<PasswordPolicy>(() => options.policy?.value ?? policyInfo.value?.policy ?? createDefaultPasswordPolicy())
  const rules = computed(() => checkPasswordRules(password.value, { email: options.email?.value ?? null, rules: policy.value.rules }))
  const evaluation = ref<PasswordEvaluation | null>(null)
  const isEvaluating = ref(false)
  let lastEvaluationAt = 0
  let pendingTimer: ReturnType<typeof setTimeout> | null = null
  let evaluationRound = 0

  function discardEvaluation(): void {
    evaluation.value = null
    evaluationRound++
    isEvaluating.value = false
  }

  async function evaluateNow(): Promise<void> {
    pendingTimer = null
    const candidate = password.value
    if (!candidate || options.isEnabled?.value === false) return discardEvaluation()
    lastEvaluationAt = Date.now()
    const round = ++evaluationRound
    isEvaluating.value = true
    try {
      if (!options.policy?.value) await loadPasswordPolicy()
      const result = await evaluateInWorkers(candidate, policy.value, rules.value, policyInfo.value, options.userInputs?.value ?? [])
      if (round === evaluationRound) evaluation.value = result
    }
    finally {
      if (round === evaluationRound) isEvaluating.value = false
    }
  }

  function scheduleEvaluation(): void {
    if (import.meta.server || pendingTimer) return
    pendingTimer = setTimeout(() => void evaluateNow(), Math.max(0, lastEvaluationAt + EVALUATION_INTERVAL_MS - Date.now()))
  }

  onMounted(() => {
    void loadPasswordPolicy()
    watch([password, () => options.email?.value, policy, () => options.isEnabled?.value], () => {
      if (password.value) scheduleEvaluation()
      else discardEvaluation()
    }, { immediate: true, deep: true })
  })
  onBeforeUnmount(() => {
    if (pendingTimer) clearTimeout(pendingTimer)
    evaluationRound++
  })

  return { rules, evaluation, isEvaluating, policy, evaluateNow }
}

/**
 * Check before submitting a member's new password: active rules and the meter's verdict. Returns the message to
 * show ('' = go ahead; "pending" also goes ahead because the server decides).
 */
export function usePasswordPrecheck() {
  const { translate, translateMessage } = useI18n()
  const policyInfo = usePasswordPolicyInfo()
  return (password: string, email: string | null | undefined, decision: PasswordDecision | null): string => {
    const rules = checkPasswordRules(password, { email: email ?? null, rules: policyInfo.value?.policy.rules })
    if (!rules.passed) return listRuleViolationMessages(rules).map(translateMessage).join(' ')
    return decision === 'reject' ? translate('password.tooWeak') : ''
  }
}
