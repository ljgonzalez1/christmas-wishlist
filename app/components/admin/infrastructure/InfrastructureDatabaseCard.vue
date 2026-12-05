<script setup lang="ts">
import type { DatabaseConnection, InfrastructureView } from '#shared/contracts/infrastructure'
import { databaseUpdateSchema } from '#shared/validation/infrastructure'
import { useConnectionTest, useInfrastructureSection } from '~/composables/infrastructure-section'
import { useI18n } from '~/composables/i18n'
import { useAdminInfrastructureService } from '~/composables/services'

/** Another connection to the same data, or a new password set on the server too. */
const props = defineProps<{ database: DatabaseConnection }>()
const emit = defineEmits<{ saved: [view: InfrastructureView] }>()
const { translate } = useI18n()
const service = useAdminInfrastructureService()
const values = reactive<DatabaseConnection>(structuredClone(props.database))
const changePassword = ref(false)
const newPassword = ref('')
const { fieldErrors, formError, isSaving, currentPassword, saveSection } = useInfrastructureSection(
  databaseUpdateSchema,
  () => ({ connection: values, newPassword: changePassword.value ? newPassword.value : undefined }),
  request => service.saveDatabase(request),
  (view) => {
    changePassword.value = false
    newPassword.value = ''
    emit('saved', view)
  },
  { isConfirmed: true },
)
const { check, isTesting, testConnection } = useConnectionTest(() => service.testDatabase(values))
</script>

<template>
  <FormCard
    :title="translate('admin.infrastructure.databaseTitle')"
    :lead="translate('admin.infrastructure.databaseLead')"
    :error="formError"
    :is-saving="isSaving"
    @submit="saveSection"
  >
    <DockerNote :message="translate('setup.notes.database')" />
    <DatabaseFields
      v-model:change-password="changePassword"
      v-model:new-password="newPassword"
      :values="values"
      :errors="fieldErrors"
      is-password-kept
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
