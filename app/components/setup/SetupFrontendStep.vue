<script setup lang="ts">
import { normalizeHostEntry } from '#shared/network/origins'
import type { SetupWizard } from '~/composables/setup-wizard'
import { useI18n } from '~/composables/i18n'

/**
 * Where the site is opened: only hosts (the pages always live at "/"), any name, with or without HTTPS or a proxy;
 * the first concrete one is used in e-mails.
 */
const props = defineProps<{ wizard: SetupWizard, errors: Record<string, string> }>()
const network = toRef(props.wizard.values, 'network')
const { translate } = useI18n()
const suggestions = computed(() => [props.wizard.requestOrigin.value, '*'].filter(Boolean))
</script>

<template>
  <div class="grid gap-4">
    <EntryListField
      v-model="network.frontendOrigins"
      required
      :label="translate('setup.origins')"
      :hint="translate('setup.hostHint')"
      :placeholder="translate('setup.hostPlaceholder')"
      :normalize="normalizeHostEntry"
      :invalid-message="translate('validation.frontendPath')"
      :first-label="translate('setup.first')"
      :suggestions="suggestions"
      :error="errors.frontendOrigins"
    />
  </div>
</template>
