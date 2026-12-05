<script setup lang="ts">
import type { ConnectionCheck } from '#shared/contracts/infrastructure'
import { useI18n } from '~/composables/i18n'

/** "Test the connection" and its answer, announced politely. */
defineProps<{ check: ConnectionCheck | null, isTesting: boolean }>()
const emit = defineEmits<{ test: [] }>()
const { translate } = useI18n()
</script>

<template>
  <div class="flex flex-wrap items-center gap-3">
    <button
      type="button"
      class="btn btn-ghost"
      :disabled="isTesting"
      @click="emit('test')"
    >
      {{ isTesting ? translate('setup.testing') : translate('setup.test') }}
    </button>
    <ConnectionCheckResult :check="check" />
  </div>
</template>
