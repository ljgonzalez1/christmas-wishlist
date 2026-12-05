<script setup lang="ts">
import { useI18n } from '~/composables/i18n'
import type { SubmissionState } from '~/utils/sign-up-steps'

/**
 * While the request travels in the background: how to install the site as an app on this device (the browser's own
 * dialog where there is one, illustrated steps elsewhere). Continuing waits for the request.
 */
defineProps<{ state: SubmissionState, failure: string, canFix: boolean, focusOnMount: boolean }>()
const emit = defineEmits<{ continue: [], fix: [], retry: [] }>()
const { translate } = useI18n()
</script>

<template>
  <FlowStepFrame
    :title="translate('auth.flow.install.title')"
    :lead="translate('auth.flow.install.lead')"
    :can-go-back="false"
    :can-continue="state === 'sent'"
    :is-busy="state === 'sending'"
    :focus-on-mount="focusOnMount"
    @continue="emit('continue')"
  >
    <p
      class="glass-soft flex items-center gap-2 p-3 text-sm font-semibold"
      :class="state === 'failed' ? 'border-bad/40 bg-bad/10' : state === 'sent' ? 'border-ok/40 bg-ok/10' : ''"
      role="status"
    >
      <span
        v-if="state === 'sending'"
        class="spinner"
        aria-hidden="true"
      />
      {{ state === 'sending' ? translate('auth.flow.sending') : state === 'sent' ? translate('auth.flow.sent') : translate('auth.flow.sendFailed', { message: failure }) }}
    </p>
    <div
      v-if="state === 'failed'"
      class="flex flex-wrap gap-2"
    >
      <button
        v-if="canFix"
        type="button"
        class="btn btn-primary"
        @click="emit('fix')"
      >
        {{ translate('auth.flow.fixStep') }}
      </button>
      <button
        v-else
        type="button"
        class="btn btn-primary"
        @click="emit('retry')"
      >
        {{ translate('auth.flow.retry') }}
      </button>
    </div>
    <InstallAppCard embedded />
  </FlowStepFrame>
</template>
