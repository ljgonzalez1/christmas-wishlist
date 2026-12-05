<script setup lang="ts">
import { useI18n } from '~/composables/i18n'
import { useSystemOverview } from '~/composables/system-overview'

/**
 * Health of the database and the photo store, the problem log (each problem opens with its lines in the log), the
 * deployment identity and the log files (each opened from a fresh copy on the photo address).
 */
definePageMeta({ layout: 'admin' })
const { translate } = useI18n()
useHead(() => ({ title: translate('admin.system.title') }))
const { systemInfo, dismissAlert } = await useSystemOverview()
const openFingerprint = ref<string | null>(null)

async function dismissOpenAlert(fingerprint: string): Promise<void> {
  await dismissAlert(fingerprint)
  openFingerprint.value = null
}
</script>

<template>
  <div class="grid gap-3 sm:gap-4">
    <PageHeader
      :title="translate('admin.system.title')"
      :lead="translate('admin.system.lead')"
    />
    <div
      v-if="!systemInfo"
      class="grid place-items-center py-16"
    >
      <AppLoader />
    </div>
    <template v-else>
      <SystemHealthTiles :info="systemInfo" />
      <SystemAlertList
        :alerts="systemInfo.alerts"
        @dismiss="dismissAlert"
        @open="openFingerprint = $event"
      />
      <DeploymentIdentity :deployment="systemInfo.deployment" />
      <LogFilesCard :logs="systemInfo.logs" />
    </template>
    <SystemAlertModal
      :fingerprint="openFingerprint"
      @close="openFingerprint = null"
      @dismiss="dismissOpenAlert"
    />
  </div>
</template>
