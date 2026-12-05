<script setup lang="ts">
import type { UsernameCheckState } from '~/composables/username-availability'
import type { MessageKey } from '#shared/i18n/message-types'
import { useI18n } from '~/composables/i18n'

/** Live line under the username: checking, free, taken… (announced politely to screen readers). */
const props = defineProps<{ state: UsernameCheckState }>()
const { translate } = useI18n()
const STATE_TEXT_KEYS: Record<UsernameCheckState, MessageKey | null> = {
  idle: null, checking: 'auth.usernameChecking', available: 'auth.usernameAvailable', taken: 'errors.usernameTaken',
  reserved: 'validation.usernameReserved', invalid: 'auth.usernameHint', unknown: 'auth.usernameUnknown',
}
const STATE_CLASSES: Record<UsernameCheckState, string> = {
  idle: '', checking: 'text-muted', available: 'text-ok', taken: 'text-bad', reserved: 'text-bad', invalid: 'text-bad', unknown: 'text-muted',
}
const textKey = computed(() => STATE_TEXT_KEYS[props.state])
</script>

<template>
  <p
    class="hint min-h-[1.25rem] font-semibold"
    :class="STATE_CLASSES[state]"
    aria-live="polite"
  >
    <template v-if="textKey">
      {{ translate(textKey) }}
    </template>
  </p>
</template>
