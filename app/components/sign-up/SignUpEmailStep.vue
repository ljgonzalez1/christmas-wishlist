<script setup lang="ts">
import type { SignUpVerification } from '~/composables/sign-up-verification'
import { useI18n } from '~/composables/i18n'

/** The address that receives the code; a dialog asks to confirm it before anything is sent (plus a bot honeypot). */
const props = defineProps<{ verification: SignUpVerification, focusOnMount: boolean }>()
const { translate } = useI18n()
const { email, website, errorMessage, isBusy, isConfirmOpen, cooldownSeconds } = props.verification
const fieldIds = { email: useId(), hint: useId(), error: useId(), honeypot: useId() }
const emailInput = ref<HTMLInputElement | null>(null)

function returnToEmailField(): void {
  isConfirmOpen.value = false
  void nextTick(() => emailInput.value?.focus())
}
</script>

<template>
  <div>
    <FlowStepFrame
      :title="translate('auth.flow.email.title')"
      :lead="translate('auth.flow.email.lead')"
      :can-go-back="false"
      :can-continue="email.trim().length > 3 && cooldownSeconds === 0"
      :is-busy="isBusy"
      :focus-on-mount="focusOnMount"
      :continue-label="cooldownSeconds > 0 ? translate('auth.wait', { seconds: cooldownSeconds }) : ''"
      @continue="verification.askToConfirmEmail"
      @blocked="verification.askToConfirmEmail"
    >
      <div>
        <label
          :for="fieldIds.email"
          class="label"
        >{{ translate('auth.yourEmail') }}<RequiredMark :is-required="true" /></label>
        <input
          :id="fieldIds.email"
          ref="emailInput"
          v-model="email"
          class="input"
          type="email"
          inputmode="email"
          autocomplete="email"
          autocapitalize="off"
          spellcheck="false"
          maxlength="254"
          required
          aria-required="true"
          :aria-invalid="!!errorMessage"
          :aria-describedby="errorMessage ? `${fieldIds.hint} ${fieldIds.error}` : fieldIds.hint"
        >
        <p
          :id="fieldIds.hint"
          class="hint"
        >
          {{ translate('auth.emailHint') }}
        </p>
        <p
          v-if="errorMessage"
          :id="fieldIds.error"
          class="field-error"
          role="alert"
        >
          {{ errorMessage }}
        </p>
      </div>
      <div
        class="absolute -left-[9999px] size-px overflow-hidden"
        aria-hidden="true"
      >
        <label :for="fieldIds.honeypot">{{ translate('auth.honeypot') }}</label>
        <input
          :id="fieldIds.honeypot"
          v-model="website"
          tabindex="-1"
          autocomplete="off"
        >
      </div>
    </FlowStepFrame>
    <BaseModal
      :open="isConfirmOpen"
      :title="translate('auth.flow.emailConfirmTitle')"
      size="sm"
      @close="returnToEmailField"
    >
      <p>{{ translate('auth.flow.emailConfirmLead') }}</p>
      <p class="mt-2 break-all rounded-xl bg-surface-soft px-3 py-2 text-lg font-extrabold">
        {{ email }}
      </p>
      <p class="hint mt-2">
        {{ translate('auth.flow.emailConfirmHint') }}
      </p>
      <template #footer>
        <button
          type="button"
          class="btn btn-ghost"
          :disabled="isBusy"
          @click="returnToEmailField"
        >
          {{ translate('auth.flow.emailConfirmFix') }}
        </button>
        <button
          type="button"
          class="btn btn-primary"
          :disabled="isBusy"
          @click="verification.requestCode"
        >
          <span
            v-if="isBusy"
            class="spinner"
            aria-hidden="true"
          />{{ translate('auth.flow.emailConfirmYes') }}
        </button>
      </template>
    </BaseModal>
  </div>
</template>
