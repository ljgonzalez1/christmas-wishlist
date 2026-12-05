<script setup lang="ts">
import { createForbiddenCharacterMessage } from '#shared/password/rule-messages'
import type { PasswordRuleCheck, PasswordRulesResult } from '#shared/password/rules'
import { useI18n } from '~/composables/i18n'

/**
 * The requirements checklist, updated as the person types. It only lists the simplified policy; checks such as
 * "accepted characters" appear only when broken, naming the character typed (never the accepted set).
 */
const props = defineProps<{ password: string, rules: PasswordRulesResult, admin: boolean }>()
const { translate, translateMessage } = useI18n()

const visibleChecks = computed(() => props.rules.checks.filter(check => check.id !== 'empty' && (!check.isHiddenUntilFailed || !check.passed)))

function describeCheck(check: PasswordRuleCheck): string {
  if (check.id === 'charset' && props.rules.forbiddenCharacters.length > 0) {
    return props.rules.forbiddenCharacters.map(character => translateMessage(createForbiddenCharacterMessage(character))).join(' ')
  }
  return translate(check.message.key, check.message.params)
}

function selectCheckClass(check: PasswordRuleCheck): string {
  if (!props.password) return 'text-muted'
  if (check.passed) return 'text-ok'
  if (props.admin) return 'text-warn'
  // A rule that was not told upfront only shows up because it was broken: it must stand out
  return check.isHiddenUntilFailed ? 'font-semibold text-bad' : 'text-muted'
}

function selectCheckMark(check: PasswordRuleCheck): string {
  if (props.password && check.passed) return '✔'
  return props.admin && props.password ? '⚠' : '•'
}
</script>

<template>
  <div v-if="visibleChecks.length > 0">
    <p class="mb-1 text-sm font-semibold">
      {{ translate('password.rulesTitle') }}
    </p>
    <ul
      class="grid gap-x-3 gap-y-0.5 text-sm sm:grid-cols-2"
      aria-live="polite"
    >
      <li
        v-for="check in visibleChecks"
        :key="check.id"
        class="flex items-start gap-1.5"
        :class="selectCheckClass(check)"
      >
        <span aria-hidden="true">{{ selectCheckMark(check) }}</span>
        <span class="min-w-0">{{ describeCheck(check) }}<span class="sr-only">{{ password && check.passed ? translate('password.ok') : translate('password.missing') }}</span></span>
      </li>
    </ul>
  </div>
</template>
