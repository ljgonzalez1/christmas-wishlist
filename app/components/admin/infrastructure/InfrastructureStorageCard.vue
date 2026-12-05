<script setup lang="ts">
import { BUCKET_ROLES, type InfrastructureView, type StorageBuckets, type StorageConnection } from '#shared/contracts/infrastructure'
import { storageUpdateSchema } from '#shared/validation/infrastructure'
import { useConnectionTest, useInfrastructureSection } from '~/composables/infrastructure-section'
import { useI18n } from '~/composables/i18n'
import { useAdminInfrastructureService } from '~/composables/services'

/**
 * Another S3 server or folder: tested (the four buckets, created there when missing), every file copied to it, then
 * saved (the saved secret stays unless a new one is typed). The bucket names are fixed since the setup.
 */
const props = defineProps<{ storage: StorageConnection, buckets: StorageBuckets, hasSecret: boolean }>()
const emit = defineEmits<{ saved: [view: InfrastructureView] }>()
const { translate } = useI18n()
const service = useAdminInfrastructureService()
const values = reactive<StorageConnection>(structuredClone(props.storage))
const { fieldErrors, formError, isSaving, currentPassword, saveSection } = useInfrastructureSection(
  storageUpdateSchema, () => ({ connection: values }), request => service.saveStorage(request), view => emit('saved', view), { isConfirmed: true },
)
const { check, isTesting, testConnection } = useConnectionTest(() => service.testStorage(values))
</script>

<template>
  <FormCard
    :title="translate('admin.infrastructure.storageTitle')"
    :lead="translate('admin.infrastructure.storageLead')"
    :error="formError"
    :is-saving="isSaving"
    @submit="saveSection"
  >
    <DockerNote :message="translate('setup.notes.storage')" />
    <StorageFields
      :values="values"
      :errors="fieldErrors"
      :is-secret-kept="hasSecret"
    />
    <BucketFields
      :values="{ ...buckets }"
      :fixed-roles="BUCKET_ROLES"
    />
    <ConnectionTestRow
      :check="check"
      :is-testing="isTesting"
      @test="testConnection"
    />
    <ConfirmPasswordField
      v-model="currentPassword"
      :error="fieldErrors.currentPassword"
    />
  </FormCard>
</template>
