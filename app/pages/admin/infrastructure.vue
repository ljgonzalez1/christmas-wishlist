<script setup lang="ts">
import type { InfrastructureView } from '#shared/contracts/infrastructure'
import { getLocaleProfile } from '#shared/i18n/locale-profiles'
import { useI18n } from '~/composables/i18n'
import { useAdminInfrastructureService } from '~/composables/services'
import { loadPageData, readLoadFailureMessage } from '~/utils/page-data'

/** Everything the setup chose, editable part by part (each card saves on its own). */
definePageMeta({ layout: 'admin' })
const { translate } = useI18n()
useHead(() => ({ title: translate('admin.infrastructure.title') }))
const service = useAdminInfrastructureService()
const { data: view, error } = await useAsyncData('admin-infrastructure', () => loadPageData(() => service.fetchInfrastructure()))

function applyView(saved: InfrastructureView): void {
  view.value = saved
}
</script>

<template>
  <div class="grid gap-3 sm:gap-5">
    <PageHeader
      :title="translate('admin.infrastructure.title')"
      :lead="translate('admin.infrastructure.lead')"
    />
    <p
      v-if="!view"
      class="field-error"
      role="alert"
    >
      {{ readLoadFailureMessage(error, translate('common.unknownError')) }}
    </p>
    <template v-else>
      <p class="hint">
        {{ translate('admin.infrastructure.keysDirectory', { directory: view.keysDirectory }) }}
        {{ translate('admin.settings.structureLocale', { region: getLocaleProfile(view.structureLocale).nativeName }) }}
      </p>
      <InfrastructureIdentityCard
        :identity="view.identity"
        @saved="applyView"
      />
      <InfrastructureNetworkCard
        :network="view.network"
        :buckets="view.buckets"
        @saved="applyView"
      />
      <InfrastructureStorageCard
        :storage="view.storage"
        :buckets="view.buckets"
        :has-secret="view.hasStorageSecret"
        @saved="applyView"
      />
      <InfrastructureDatabaseCard
        :database="view.database"
        @saved="applyView"
      />
      <InfrastructureKeysCard />
    </template>
  </div>
</template>
