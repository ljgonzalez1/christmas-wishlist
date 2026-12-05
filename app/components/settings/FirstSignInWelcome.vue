<script setup lang="ts">
import { useI18n } from '~/composables/i18n'
import { useFirstSignInWelcome } from '~/composables/sign-in-landing'

/** Shown once, right after the account's first sign-in: the profile comes first so the family knows what to give. */
const { translate } = useI18n()
const isWelcomeShown = useFirstSignInWelcome()
onBeforeUnmount(() => {
  isWelcomeShown.value = false
})
</script>

<template>
  <p
    v-if="isWelcomeShown"
    role="status"
    class="glass-soft ln-pop-in border-ok/40 bg-ok/10 p-3 text-sm font-semibold"
  >
    {{ translate('settings.firstSignIn') }}
  </p>
</template>
