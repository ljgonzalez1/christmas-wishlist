<script setup lang="ts">
import type { PasswordEvaluation } from '#shared/password/evaluation-types'
import type { PasswordPolicy } from '#shared/password/policy'
import { listRuleViolationMessages } from '#shared/password/rule-messages'
import { checkPasswordRules } from '#shared/password/rules'
import { useI18n } from '~/composables/i18n'
import { useAdminPasswordService } from '~/composables/services'
import { useToast } from '~/composables/toast'
import { readFailureMessage } from '~/utils/failure-message'

/**
 * Tries a password against the DRAFT policy with the same Web Workers as the sign-up page; the server can give
 * its own verdict too. Nothing is stored.
 */
const props = defineProps<{ policy: PasswordPolicy }>()
const { translate, translateMessage } = useI18n()
const passwordService = useAdminPasswordService()
const toast = useToast()
const sampleFieldId = useId()
const sample = ref('')
const browserEvaluation = ref<PasswordEvaluation | null>(null)
const isEvaluating = ref(false)
const serverEvaluation = ref<PasswordEvaluation | null>(null)
const isAskingServer = ref(false)
const rules = computed(() => checkPasswordRules(sample.value, { rules: props.policy.rules }))
const ruleProblems = computed(() => (sample.value ? listRuleViolationMessages(rules.value).map(translateMessage) : []))

watch(sample, () => {
  serverEvaluation.value = null
})

function storeBrowserEvaluation(evaluation: PasswordEvaluation | null, isRunning: boolean): void {
  browserEvaluation.value = evaluation
  isEvaluating.value = isRunning
}

async function evaluateOnServer(): Promise<void> {
  if (!sample.value) return
  isAskingServer.value = true
  try {
    serverEvaluation.value = (await passwordService.testPassword({ password: sample.value, policy: props.policy })).evaluation
  }
  catch (error) {
    toast.showError(readFailureMessage(error, translate('common.unknownError')))
  }
  finally {
    isAskingServer.value = false
  }
}
</script>

<template>
  <section class="card grid gap-3 sm:gap-4">
    <h2 class="section-title">
      {{ translate('admin.passwords.testerTitle') }}
    </h2>
    <p class="text-sm text-muted">
      {{ translate('admin.passwords.testerLead') }}
    </p>
    <div>
      <label
        :for="sampleFieldId"
        class="label"

        data-no-mark
      >{{ translate('admin.passwords.testerPh') }}</label>
      <input
        :id="sampleFieldId"
        v-model="sample"
        type="text"
        data-raw
        class="input font-mono"
        autocomplete="off"
        autocapitalize="off"
        spellcheck="false"
        maxlength="1024"
      >
    </div>
    <PasswordMeter
      :password="sample"
      :policy="policy"
      @evaluation="storeBrowserEvaluation"
    />
    <PasswordTesterTable
      v-if="sample"
      :policy="policy"
      :browser="browserEvaluation"
      :server="serverEvaluation"
      :is-evaluating="isEvaluating"
      :rules-passed="rules.passed"
    />
    <ul
      v-if="ruleProblems.length"
      class="grid list-disc gap-0.5 ps-5 text-sm text-warn"
    >
      <li
        v-for="problem in ruleProblems"
        :key="problem"
      >
        {{ problem }}
      </li>
    </ul>
    <ul
      v-if="serverEvaluation?.reasons.length"
      class="grid list-disc gap-0.5 ps-5 text-sm"
    >
      <li
        v-for="reason in serverEvaluation.reasons"
        :key="reason"
      >
        {{ translate('admin.passwords.serverResult') }}: {{ translateMessage(reason) }}
      </li>
    </ul>
    <div>
      <button
        type="button"
        class="btn btn-ghost"
        :disabled="!sample || isAskingServer"
        @click="evaluateOnServer"
      >
        <span
          v-if="isAskingServer"
          class="spinner"
        />{{ translate('admin.passwords.serverTest') }}
      </button>
    </div>
  </section>
</template>
