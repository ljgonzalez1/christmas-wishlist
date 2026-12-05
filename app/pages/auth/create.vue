<script setup lang="ts">
import { PAGE_PATHS } from '#shared/constants/routes'
import { useI18n } from '~/composables/i18n'
import { useSignUpDraft } from '~/composables/sign-up-draft'
import { useFlowNavigation } from '~/composables/flow-navigation'
import { useSignUpVerification } from '~/composables/sign-up-verification'
import { useSiteSettings } from '~/composables/site-settings'
import { useSignUpSubmission } from '~/composables/sign-up-submission'
import { readLinkToken, takeInvitationToken } from '~/utils/link-token'
import { listSignUpSteps, type SignUpStep } from '~/utils/sign-up-steps'

/**
 * Account request, one screen per step sliding sideways: e-mail (confirmed in a dialog), code, names, access, photo,
 * phone, birthday, likes, shipping; the request leaves in the background on the install screen; then the wait
 * for approval and the home page. Nothing is sent before that, and going back keeps every value.
 */
definePageMeta({ layout: 'auth' })
const { translate } = useI18n()
useHead(() => ({ title: translate('auth.registerTitle') }))
const settings = useSiteSettings()
const linkToken = readLinkToken(useRoute().query.token)
const steps = computed(() => listSignUpSteps(settings.value.requireEmailCode))
const { step, direction, stepIndex, goToStep, goToNextStep, goToPreviousStep } = useFlowNavigation<SignUpStep>(steps, 'email')
const verification = useSignUpVerification({ codeSent: () => goToStep('code'), verified: () => goToStep('names') })
const draft = useSignUpDraft(verification.email, verification.registrationToken)
const isVerifyingLink = ref(!!linkToken)
/** The first screen keeps the page's natural focus; later ones take it */
const hasMoved = ref(false)
const { submission, submitInBackground, returnToFailedStep } = useSignUpSubmission(draft.submitRegistration, goToStep)
const isInvited = ref(false)

watch(step, () => {
  hasMoved.value = true
})

function leaveAddressStep(): void {
  goToNextStep()
  void submitInBackground()
}

onMounted(async () => {
  const invitationToken = takeInvitationToken()
  if (invitationToken) {
    isVerifyingLink.value = true
    isInvited.value = await verification.openInvitation(invitationToken)
    if (isInvited.value) goToStep('names')
    isVerifyingLink.value = false
    return
  }
  if (!linkToken) return
  if (await verification.verifyLinkToken(linkToken)) goToStep('names')
  isVerifyingLink.value = false
})
</script>

<template>
  <div>
    <h1 class="title-display text-fluid-h1">
      {{ translate('auth.registerTitle') }}
    </h1>
    <p
      v-if="settings.registrationMode === 'admin' && !isInvited && !isVerifyingLink"
      class="field-error mt-4"
    >
      {{ verification.errorMessage.value || translate('auth.registrationClosed') }}
    </p>
    <template v-else>
      <p
        v-if="isInvited"
        class="glass-soft mt-3 border-ok/40 bg-ok/10 p-3 font-semibold"
        role="status"
      >
        {{ translate('membership.invitedBy', { name: verification.inviterName.value }) }}
      </p>

      <FlowProgress
        class="mt-3 sm:mt-4"
        :labels="steps.map(step => translate(`auth.flow.${step}.short`))"
        :current-index="stepIndex"
      />
      <div
        v-if="isVerifyingLink"
        class="grid place-items-center gap-3 py-10"
        role="status"
      >
        <span
          class="spinner size-8"
          aria-hidden="true"
        />{{ translate('auth.flow.verifyingLink') }}
      </div>
      <div
        v-else
        class="mt-4 overflow-x-clip sm:mt-6"
      >
        <Transition
          :name="`step-${direction}`"
          mode="out-in"
        >
          <SignUpEmailStep
            v-if="step === 'email'"
            :verification="verification"
            :focus-on-mount="hasMoved"
          />
          <SignUpCodeStep
            v-else-if="step === 'code'"
            :verification="verification"
            :focus-on-mount="hasMoved"
            @back="goToStep('email')"
          />
          <SignUpNamesStep
            v-else-if="step === 'names'"
            :draft="draft"
            :focus-on-mount="hasMoved"
            @continue="goToNextStep"
            @back="goToStep('email')"
          />
          <SignUpAccountStep
            v-else-if="step === 'account'"
            :draft="draft"
            :email="verification.email.value"
            :focus-on-mount="hasMoved"
            @continue="goToNextStep"
            @back="goToPreviousStep"
          />
          <SignUpPhotoStep
            v-else-if="step === 'photo'"
            :draft="draft"
            :email="verification.email.value"
            :focus-on-mount="hasMoved"
            @continue="goToNextStep"
            @back="goToPreviousStep"
          />
          <SignUpPhoneStep
            v-else-if="step === 'phone'"
            :draft="draft"
            :focus-on-mount="hasMoved"
            @continue="goToNextStep"
            @back="goToPreviousStep"
          />
          <SignUpBirthdayStep
            v-else-if="step === 'birthday'"
            :draft="draft"
            :focus-on-mount="hasMoved"
            @continue="goToNextStep"
            @back="goToPreviousStep"
          />
          <SignUpLikesStep
            v-else-if="step === 'likes'"
            :draft="draft"
            :focus-on-mount="hasMoved"
            @continue="goToNextStep"
            @back="goToPreviousStep"
          />
          <SignUpBudgetStep
            v-else-if="step === 'budget'"
            :draft="draft"
            :focus-on-mount="hasMoved"
            @continue="goToNextStep"
            @back="goToPreviousStep"
          />
          <SignUpAddressStep
            v-else-if="step === 'address'"
            :draft="draft"
            :focus-on-mount="hasMoved"
            @continue="leaveAddressStep"
            @back="goToPreviousStep"
          />
          <SignUpInstallStep
            v-else-if="step === 'install'"
            :state="submission.state"
            :failure="submission.message"
            :can-fix="submission.failedStep !== null"
            :focus-on-mount="hasMoved"
            @continue="goToNextStep"
            @fix="returnToFailedStep"
            @retry="submitInBackground"
          />
          <SignUpWaitingStep
            v-else
            :email="verification.email.value"
            :message="submission.message"
            :is-approved="isInvited"
            :focus-on-mount="hasMoved"
          />
        </Transition>
      </div>
    </template>
    <p
      v-if="step === 'email' || step === 'code'"
      class="mt-4 text-sm sm:mt-6"
    >
      {{ translate('auth.haveAccount') }} <NuxtLink
        :to="PAGE_PATHS.signIn"
        class="link"
      >
        {{ translate('nav.login') }}
      </NuxtLink>
    </p>
  </div>
</template>
