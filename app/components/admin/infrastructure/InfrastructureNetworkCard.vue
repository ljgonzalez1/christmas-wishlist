<script setup lang="ts">
import type { InfrastructureView, NetworkSettings, StorageBuckets } from '#shared/contracts/infrastructure'
import { DOCKER_INTERNAL_ORIGIN } from '#shared/network/cors'
import { normalizeEndpointEntry } from '#shared/network/endpoints'
import { describeNetworkProblems, findNetworkProblems } from '#shared/network/network-problems'
import { normalizeHostEntry } from '#shared/network/origins'
import { networkUpdateSchema } from '#shared/validation/infrastructure'
import { useInfrastructureSection } from '~/composables/infrastructure-section'
import { useI18n } from '~/composables/i18n'
import { useAdminInfrastructureService } from '~/composables/services'

/**
 * Site hosts, API entries (in priority order), where the buckets are served, proxies, session domain, CORS and the
 * members' path template. The address checks run here as they are typed (the server repeats them, and also refuses
 * a path a member's name already takes).
 */
const props = defineProps<{ network: NetworkSettings, buckets: StorageBuckets }>()
const emit = defineEmits<{ saved: [view: InfrastructureView] }>()
const { translate, translateMessage } = useI18n()
const service = useAdminInfrastructureService()
const buildSegments = useRuntimeConfig().public.buildSegments
const values = reactive<NetworkSettings>(structuredClone(props.network))
const { fieldErrors, formError, isSaving, currentPassword, saveSection } = useInfrastructureSection(
  networkUpdateSchema, () => ({ network: values }), request => service.saveNetwork(request), view => emit('saved', view), { isConfirmed: true },
)
const addressErrors = computed(() => Object.fromEntries(Object.entries(describeNetworkProblems(findNetworkProblems(values, props.buckets, buildSegments), ''))
  .map(([field, message]) => [field, translateMessage(message)])))
const readFieldError = (field: string): string => fieldErrors.value[field] ?? addressErrors.value[field] ?? ''
</script>

<template>
  <FormCard
    :title="translate('admin.infrastructure.networkTitle')"
    :lead="translate('admin.infrastructure.networkLead')"
    :error="formError"
    :is-saving="isSaving"
    @submit="saveSection"
  >
    <EntryListField
      v-model="values.frontendOrigins"
      required
      :label="translate('admin.infrastructure.frontendOrigins')"
      :hint="translate('setup.hostHint')"
      :placeholder="translate('setup.hostPlaceholder')"
      :normalize="normalizeHostEntry"
      :invalid-message="translate('validation.frontendPath')"
      :first-label="translate('setup.first')"
      :suggestions="['*']"
      :error="readFieldError('frontendOrigins')"
    />
    <EntryListField
      v-model="values.apiEntries"
      required
      numbered
      :label="translate('setup.apiEntries')"
      :hint="translate('setup.apiEntriesHint')"
      :placeholder="translate('setup.endpointPlaceholder')"
      :normalize="normalizeEndpointEntry"
      :invalid-message="translate('validation.endpoint')"
      :suggestions="[DOCKER_INTERNAL_ORIGIN]"
      :error="readFieldError('apiEntries')"
    />
    <EntryListField
      v-model="values.cdnEntries"
      required
      :label="translate('setup.cdnEntries')"
      :hint="translate('setup.cdnEntriesHint')"
      :placeholder="translate('setup.filePlaceholder')"
      :normalize="normalizeEndpointEntry"
      :invalid-message="translate('validation.endpoint')"
      :error="readFieldError('cdnEntries')"
    />
    <UserPathField
      v-model="values.userPathTemplate"
      :error="readFieldError('userPathTemplate')"
    />
    <ProxyFields
      :network="values"
      :errors="fieldErrors"
    />
    <CorsFields
      :network="values"
      :errors="fieldErrors"
    />
    <ConfirmPasswordField
      v-model="currentPassword"
      :error="fieldErrors.currentPassword"
    />
  </FormCard>
</template>
