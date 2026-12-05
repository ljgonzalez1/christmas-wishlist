<script setup lang="ts">
import type { Component } from 'vue'
import type { MessageKey } from '#shared/i18n/message-types'
import SetupAccessStep from '~/components/setup/SetupAccessStep.vue'
import SetupAdminStep from '~/components/setup/SetupAdminStep.vue'
import SetupApiStep from '~/components/setup/SetupApiStep.vue'
import SetupCodeStep from '~/components/setup/SetupCodeStep.vue'
import SetupCorsStep from '~/components/setup/SetupCorsStep.vue'
import SetupDatabaseStep from '~/components/setup/SetupDatabaseStep.vue'
import SetupFrontendStep from '~/components/setup/SetupFrontendStep.vue'
import SetupKeysStep from '~/components/setup/SetupKeysStep.vue'
import SetupLanguageStep from '~/components/setup/SetupLanguageStep.vue'
import SetupLocaleStep from '~/components/setup/SetupLocaleStep.vue'
import SetupMailStep from '~/components/setup/SetupMailStep.vue'
import SetupMailTestStep from '~/components/setup/SetupMailTestStep.vue'
import SetupPathsStep from '~/components/setup/SetupPathsStep.vue'
import SetupProxiesStep from '~/components/setup/SetupProxiesStep.vue'
import SetupReviewStep from '~/components/setup/SetupReviewStep.vue'
import SetupStorageStep from '~/components/setup/SetupStorageStep.vue'
import { useI18n } from '~/composables/i18n'
import { useSetupFlow } from '~/composables/setup-flow'
import type { SetupStep } from '~/utils/setup-steps'

/**
 * The first run: the administrator configures the whole site screen by screen (Docker's values prefilled), then
 * installs it and is signed in. Every page leads here until it is done.
 */
definePageMeta({ layout: 'auth' })
const { translate } = useI18n()
useHead(() => ({ title: translate('setup.title') }))
const flow = useSetupFlow()
const { wizard, steps, step, direction, stepIndex, visibleErrors, canContinue, failure } = flow
const STEP_BODIES: Record<SetupStep, Component> = {
  code: SetupCodeStep, locale: SetupLocaleStep, language: SetupLanguageStep, keys: SetupKeysStep, database: SetupDatabaseStep,
  admin: SetupAdminStep, frontend: SetupFrontendStep, api: SetupApiStep, storage: SetupStorageStep, mail: SetupMailStep,
  mailTest: SetupMailTestStep, proxies: SetupProxiesStep, cors: SetupCorsStep, paths: SetupPathsStep, access: SetupAccessStep,
  review: SetupReviewStep,
}
const CONTINUE_LABELS: Partial<Record<SetupStep, MessageKey>> = {
  code: 'setup.codeVerify', keys: 'setup.keySave', database: 'setup.saveAndContinue', mail: 'setup.saveAndContinue', review: 'setup.install',
}
const continueLabel = computed(() => {
  const key = CONTINUE_LABELS[step.value]
  if (step.value === 'review' && wizard.isBusy.value) return translate('setup.installing')
  return key ? translate(key) : ''
})
/** The first screen keeps the page's natural focus; later ones take it */
const hasMoved = ref(false)

watch(step, () => {
  hasMoved.value = true
})
</script>

<template>
  <div>
    <h1 class="title-display text-fluid-h1">
      {{ translate('setup.title') }}
    </h1>
    <FlowProgress
      class="mt-3 sm:mt-4"
      :labels="steps.map(item => translate(`setup.steps.${item}.short`))"
      :current-index="stepIndex"
    />
    <div class="mt-4 overflow-x-clip sm:mt-6">
      <Transition
        :name="`step-${direction}`"
        mode="out-in"
      >
        <FlowStepFrame
          :key="step"
          :title="translate(`setup.steps.${step}.title`)"
          :lead="translate(`setup.steps.${step}.lead`)"
          :can-continue="canContinue"
          :can-go-back="stepIndex > 0"
          :is-busy="wizard.isBusy.value"
          :continue-label="continueLabel"
          :focus-on-mount="hasMoved"
          @continue="flow.advanceFromStep"
          @back="flow.goToPreviousStep"
          @blocked="flow.revealProblems"
        >
          <DockerNote
            class="mb-4"
            :message="translate(`setup.notes.${step}`)"
          />
          <component
            :is="STEP_BODIES[step]"
            :wizard="wizard"
            :errors="visibleErrors"
            @edit="flow.goToStep"
          />
          <div
            v-if="failure.message"
            class="glass-soft grid gap-2 border-bad/40 bg-bad/10 p-3"
            role="alert"
          >
            <p class="text-sm font-semibold">
              {{ step === 'review' ? translate('setup.installFailed', { message: failure.message }) : failure.message }}
            </p>
            <button
              v-if="failure.step && failure.step !== step"
              type="button"
              class="btn btn-ghost btn-sm justify-self-start"
              @click="flow.goToFailedStep"
            >
              {{ translate('setup.goFix') }}
            </button>
          </div>
        </FlowStepFrame>
      </Transition>
    </div>
  </div>
</template>
