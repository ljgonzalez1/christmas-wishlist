<script setup lang="ts">
import { useI18n } from '~/composables/i18n'
import { useSiteSettings } from '~/composables/site-settings'
import { restartWithWelcome } from '~/utils/splash-screen'

/** The request is in: wait for the admin's approval (an e-mail will say so), then go home with the welcome animation. */
withDefaults(defineProps<{ email: string, message: string, focusOnMount: boolean, isApproved?: boolean }>(), { isApproved: false })
const { translate } = useI18n()
const settings = useSiteSettings()
</script>

<template>
  <FlowStepFrame
    :title="translate('auth.flow.waiting.title')"
    :can-go-back="false"
    :focus-on-mount="focusOnMount"
    :continue-label="translate('auth.flow.goHome')"
    @continue="restartWithWelcome"
  >
    <div class="grid place-items-center gap-3 py-2 text-center">
      <LottiePlayer
        name="icon-mail"
        class="size-24"
        aria-hidden="true"
      />
      <p
        class="glass-soft border-ok/40 bg-ok/10 p-3 font-semibold sm:p-4"
        role="status"
      >
        {{ message }}
      </p>
      <p>{{ settings.registrationMode === 'request' && !isApproved ? translate('auth.flow.waitingApproval', { email }) : translate('auth.flow.waitingReady') }}</p>
    </div>
  </FlowStepFrame>
</template>
