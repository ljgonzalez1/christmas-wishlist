<script setup lang="ts">
import { DOCKER_INTERNAL_ORIGIN } from '#shared/network/cors'
import { normalizeEndpointEntry, parseEndpointEntry } from '#shared/network/endpoints'
import type { SetupWizard } from '~/composables/setup-wizard'
import { useI18n } from '~/composables/i18n'

/**
 * Where the API answers, in order of priority: any host and path, or a path alone (on every site host). Docker's
 * internal address with the same path is offered for the sentinel (browsers skip it).
 */
const props = defineProps<{ wizard: SetupWizard, errors: Record<string, string> }>()
const network = toRef(props.wizard.values, 'network')
const { translate } = useI18n()
const suggestions = computed(() => {
  const endpoints = network.value.apiEntries.map(parseEndpointEntry)
  const withPath = endpoints.find(endpoint => endpoint && endpoint.path !== '/')
  return [`${DOCKER_INTERNAL_ORIGIN}${withPath?.path ?? ''}`]
})
</script>

<template>
  <div class="grid gap-4">
    <EntryListField
      v-model="network.apiEntries"
      required
      numbered
      :label="translate('setup.apiEntries')"
      :hint="translate('setup.apiEntriesHint')"
      :placeholder="translate('setup.endpointPlaceholder')"
      :normalize="normalizeEndpointEntry"
      :invalid-message="translate('validation.endpoint')"
      :suggestions="suggestions"
      :error="errors.apiEntries"
    />
  </div>
</template>
