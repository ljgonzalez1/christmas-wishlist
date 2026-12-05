<script setup lang="ts">
import type { ConnectionCheck } from '#shared/contracts/infrastructure'
import { useI18n } from '~/composables/i18n'

/** The answer of a "test the connection" button, announced politely. */
defineProps<{ check: ConnectionCheck | null }>()
const { translate } = useI18n()
</script>

<template>
  <p
    class="min-h-5 text-sm font-semibold"
    :class="check?.isWorking ? 'text-ok' : 'text-bad'"
    aria-live="polite"
  >
    <template v-if="check">
      {{ check.isWorking ? `✓ ${translate('setup.working', { detail: check.detail })}` : `✗ ${translate('setup.notWorking', { problem: check.problem ?? '' })}` }}
    </template>
  </p>
</template>
