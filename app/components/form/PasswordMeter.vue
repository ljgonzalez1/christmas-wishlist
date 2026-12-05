<script setup lang="ts">
import type { PasswordDecision, PasswordEvaluation } from '#shared/password/evaluation-types'
import { isStrengthBarShown, type PasswordPolicy } from '#shared/password/policy'
import { useI18n } from '~/composables/i18n'
import { usePasswordStrength } from '~/composables/password-strength'

/**
 * Strength bar + requirements checklist for a NEW password (never for signing in). Members must meet the rules and
 * the minimum category; for the admin (`admin`) everything is only a warning.
 */
const props = withDefaults(defineProps<{
  password: string
  email?: string | null
  userInputs?: string[]
  admin?: boolean
  /** Draft policy (the admin's tester); otherwise the policy in force */
  policy?: PasswordPolicy | null
}>(), { email: null, userInputs: () => [], admin: false, policy: null })
const emit = defineEmits<{ decision: [decision: PasswordDecision | null], evaluation: [evaluation: PasswordEvaluation | null, isEvaluating: boolean] }>()
const { translate } = useI18n()
const { rules, evaluation, isEvaluating, policy } = usePasswordStrength(toRef(props, 'password'), {
  email: toRef(props, 'email'),
  userInputs: toRef(props, 'userInputs'),
  policy: toRef(props, 'policy'),
})
const showsBar = computed(() => isStrengthBarShown(policy.value))

const decision = computed<PasswordDecision | null>(() => {
  if (!props.password) return null
  if (!rules.value.passed) return 'reject'
  const strengthPassed = evaluation.value?.strengthPassed
  if (strengthPassed === true) return 'accept'
  return strengthPassed === false ? 'reject' : 'pending'
})

watch(decision, verdict => emit('decision', verdict), { immediate: true })
watch([evaluation, isEvaluating], () => emit('evaluation', evaluation.value, isEvaluating.value))
</script>

<template>
  <div class="mt-2 grid gap-2">
    <p
      v-if="admin"
      class="text-sm text-muted"
    >
      {{ translate('password.adminNote') }}
    </p>
    <PasswordStrengthBar
      v-if="password"
      :evaluation="evaluation"
      :is-evaluating="isEvaluating"
      :min-category="policy.strength.minCategory"
      :admin="admin"
      :shows-bar="showsBar"
    />
    <PasswordRuleList
      :password="password"
      :rules="rules"
      :admin="admin"
    />
  </div>
</template>
