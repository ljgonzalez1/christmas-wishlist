<script setup lang="ts">
import type { SignUpVerification } from '~/composables/sign-up-verification'
import { useI18n } from '~/composables/i18n'

/**
 * The 6-digit code: where it was sent and from which address, how long it lasts, another one every 2 minutes and a
 * way back to fix the e-mail. A mismatch opens a dialog and waits for the person.
 */
const props = defineProps<{ verification: SignUpVerification, focusOnMount: boolean }>()
const emit = defineEmits<{ back: [] }>()
const { translate } = useI18n()
const { email, code, sender, ttlMinutes, isBusy, codeError, isCodeComplete, cooldownSeconds, errorMessage } = props.verification
const fieldIds = { code: useId(), info: useId() }
const boxes = ref<{ focusField: () => void } | null>(null)
const SECONDS_PER_MINUTE = 60
const cooldownText = computed(() => `${Math.floor(cooldownSeconds.value / SECONDS_PER_MINUTE)}:${String(cooldownSeconds.value % SECONDS_PER_MINUTE).padStart(2, '0')}`)

function returnToCode(): void {
  props.verification.closeCodeError()
  void nextTick(() => boxes.value?.focusField())
}
</script>

<template>
  <div>
    <FlowStepFrame
      :title="translate('auth.flow.code.title')"
      :lead="translate('auth.flow.code.lead')"
      :can-continue="isCodeComplete"
      :is-busy="isBusy"
      :focus-on-mount="focusOnMount"
      :continue-label="translate('auth.flow.codeVerify')"
      @continue="verification.checkCode"
      @back="emit('back')"
    >
      <div class="grid gap-3">
        <label
          :for="fieldIds.code"
          class="label text-center"
        >{{ translate('auth.flow.codeLabel') }}<RequiredMark :is-required="true" /></label>
        <CodeBoxes
          :id="fieldIds.code"
          ref="boxes"
          v-model="code"
          :describedby="fieldIds.info"
          :invalid="!!codeError"
        />
        <div
          :id="fieldIds.info"
          class="glass-soft grid gap-1 p-3 text-sm"
        >
          <p class="font-semibold">
            {{ translate('auth.flow.codeSentTo', { email }) }}
          </p>
          <p v-if="sender">
            {{ translate('auth.flow.codeFrom', { name: sender.name, address: sender.address }) }}
          </p>
          <p>{{ translate('auth.flow.codeValidity', { minutes: ttlMinutes }) }}</p>
        </div>
        <p
          v-if="errorMessage"
          class="field-error"
          role="alert"
        >
          {{ errorMessage }}
        </p>
        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            class="btn btn-ghost btn-sm"
            :disabled="cooldownSeconds > 0 || isBusy"
            @click="verification.requestCode"
          >
            {{ translate('auth.flow.codeResend') }}
          </button>
          <span
            v-if="cooldownSeconds > 0"
            class="hint"
            role="timer"
          >{{ translate('auth.flow.codeResendIn', { time: cooldownText }) }}</span>
          <button
            type="button"
            class="btn btn-ghost btn-sm ms-auto"
            @click="emit('back')"
          >
            {{ translate('auth.flow.codeChangeEmail') }}
          </button>
        </div>
      </div>
    </FlowStepFrame>
    <BaseModal
      :open="!!codeError"
      :title="translate('auth.flow.codeErrorTitle')"
      size="sm"
      @close="returnToCode"
    >
      <p
        class="font-semibold"
        role="alert"
      >
        {{ codeError }}
      </p>
      <p class="hint mt-2">
        {{ translate('auth.flow.codeErrorHint') }}
      </p>
      <template #footer>
        <button
          type="button"
          class="btn btn-primary"
          @click="returnToCode"
        >
          {{ translate('auth.flow.codeErrorOk') }}
        </button>
      </template>
    </BaseModal>
  </div>
</template>
