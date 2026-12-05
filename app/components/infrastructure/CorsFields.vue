<script setup lang="ts">
import { CORS_MODES, type NetworkSettings } from '#shared/contracts/infrastructure'
import { buildAutomaticCorsOrigins } from '#shared/network/cors'
import { useI18n } from '~/composables/i18n'
import { normalizeCorsEntry } from '~/utils/entry-normalizers'

/**
 * Which other pages may call the API: computed from the addresses (and Docker's networks), a list edited by hand
 * that starts from the computed one, or anyone ("*", then without cookies). Edited in place.
 */
const props = defineProps<{ network: NetworkSettings, errors: Record<string, string> }>()
const network = toRef(props, 'network')
const { translate } = useI18n()
const automaticOrigins = computed(() => buildAutomaticCorsOrigins(network.value))

watch(() => network.value.corsMode, (mode) => {
  if (mode === 'custom' && network.value.corsOrigins.length === 0) network.value.corsOrigins = [...automaticOrigins.value]
})
</script>

<template>
  <div class="grid gap-4">
    <ChoiceChips
      v-model="network.corsMode"
      :label="translate('setup.corsMode')"
      :options="CORS_MODES.map(mode => ({ value: mode, label: translate(`setup.cors_${mode}`) }))"
    />
    <div v-if="network.corsMode === 'auto'">
      <p class="label">
        {{ translate('setup.corsAutoList') }}
      </p>
      <ul class="flex flex-wrap gap-1.5">
        <li
          v-for="origin in automaticOrigins"
          :key="origin"
          class="chip font-mono text-xs"
        >
          {{ origin }}
        </li>
      </ul>
    </div>
    <EntryListField
      v-else-if="network.corsMode === 'custom'"
      v-model="network.corsOrigins"
      required
      :label="translate('setup.origins')"
      :placeholder="translate('setup.originPlaceholder')"
      :normalize="normalizeCorsEntry"
      :invalid-message="translate('validation.corsEntry')"
      :suggestions="automaticOrigins"
      :error="errors.corsOrigins"
    />
    <p
      v-else
      class="glass-soft border-warn/40 bg-warn/10 p-3 text-sm font-semibold"
      role="note"
    >
      {{ translate('setup.corsAnyWarning') }}
    </p>
  </div>
</template>
