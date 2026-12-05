<script setup lang="ts">
import type { SetupWizard } from '~/composables/setup-wizard'
import { useI18n } from '~/composables/i18n'

/** The code printed in the server's log: without it nobody else can take over a fresh installation. */
const props = defineProps<{ wizard: SetupWizard, errors: Record<string, string> }>()
const code = props.wizard.code
const { translate } = useI18n()
</script>

<template>
  <FormField
    v-slot="{ id, describedBy }"
    required
    :label="translate('setup.code')"
    :hint="translate('setup.codeHint')"
  >
    <input
      :id="id"
      v-model.trim="code"
      class="input font-mono text-lg tracking-widest uppercase"
      autocomplete="one-time-code"
      autocapitalize="characters"
      spellcheck="false"
      placeholder="XXXX-XXXX-XXXX"
      :aria-describedby="describedBy"
    >
  </FormField>
</template>
