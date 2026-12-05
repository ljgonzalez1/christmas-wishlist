<script setup lang="ts">
import { SURFACES, type NetworkSettings, type Surface } from '#shared/contracts/infrastructure'
import { listEndpointOrigins } from '#shared/network/endpoints'
import { findSharedParentDomain } from '#shared/network/origins'
import { useI18n } from '~/composables/i18n'
import { normalizeProxyEntry } from '~/utils/entry-normalizers'

/**
 * Trusted reverse proxies per part (their forwarded address and scheme are believed) and the session domain shared
 * by sibling names. Edited in place.
 */
const props = defineProps<{ network: NetworkSettings, errors: Record<string, string> }>()
const network = toRef(props, 'network')
const { translate } = useI18n()
const LABEL_KEYS = { frontend: 'setup.proxyFrontend', api: 'setup.proxyApi', cdn: 'setup.proxyCdn' } as const satisfies Record<Surface, string>
const PROXY_SUGGESTIONS = ['docker', 'loopback', 'private']
const suggestedCookieDomain = computed(() => findSharedParentDomain([
  ...network.value.frontendOrigins, ...listEndpointOrigins(network.value.apiEntries), ...listEndpointOrigins(network.value.cdnEntries),
]))
</script>

<template>
  <div class="grid gap-4">
    <EntryListField
      v-for="surface in SURFACES"
      :key="surface"
      v-model="network.trustedProxies[surface]"
      :label="translate(LABEL_KEYS[surface])"
      :placeholder="translate('setup.proxyPlaceholder')"
      :normalize="normalizeProxyEntry"
      :invalid-message="translate('validation.proxy')"
      :suggestions="PROXY_SUGGESTIONS"
      :error="errors[`trustedProxies.${surface}`]"
    />
    <p class="hint">
      {{ translate('setup.proxyHint') }}
    </p>
    <FormField
      v-slot="{ id, describedBy, isInvalid }"
      optional
      :label="translate('setup.cookieDomain')"
      :hint="translate('setup.cookieDomainHint')"
      :error="errors.cookieDomain"
    >
      <input
        :id="id"
        v-model.trim="network.cookieDomain"
        class="input font-mono"
        autocapitalize="off"
        spellcheck="false"
        placeholder=".example.com"
        :aria-invalid="isInvalid"
        :aria-describedby="describedBy"
      >
      <button
        v-if="suggestedCookieDomain && suggestedCookieDomain !== network.cookieDomain"
        type="button"
        class="chip mt-1 font-mono text-xs"
        @click="network.cookieDomain = suggestedCookieDomain"
      >
        {{ translate('setup.cookieDomainSuggest', { domain: suggestedCookieDomain }) }}
      </button>
    </FormField>
  </div>
</template>
