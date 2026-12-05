<script setup lang="ts">
import { STORAGE_DRIVERS, type StorageConnection } from '#shared/contracts/infrastructure'
import { useI18n } from '~/composables/i18n'

/** Where files are kept: an S3-compatible server (Docker's Garage, AWS, R2, MinIO…) or a folder (edited in place). */
const props = withDefaults(defineProps<{ values: StorageConnection, errors: Record<string, string>, isSecretKept?: boolean }>(), { isSecretKept: false })
const storage = toRef(props, 'values')
const { translate } = useI18n()
const secretId = useId()
const S3_FIELDS = [
  { key: 'endpoint', labelKey: 'setup.endpoint', hintKey: 'setup.endpointHint', placeholder: 'https://s3.eu-west-1.amazonaws.com', wide: true },
  { key: 'region', labelKey: 'setup.region', hintKey: null, placeholder: 'us-east-1', wide: false },
  { key: 'accessKey', labelKey: 'setup.accessKey', hintKey: null, placeholder: '', wide: false },
] as const
</script>

<template>
  <div class="grid gap-3 sm:grid-cols-2">
    <ChoiceChips
      v-model="storage.driver"
      class="sm:col-span-2"
      :label="translate('setup.driver')"
      :options="STORAGE_DRIVERS.map(driver => ({ value: driver, label: translate(`setup.driver_${driver}`) }))"
    />
    <template v-if="storage.driver === 's3'">
      <FormField
        v-for="field in S3_FIELDS"
        :key="field.key"
        v-slot="{ id, describedBy, isInvalid }"
        :required="field.key !== 'region'"
        :optional="!(field.key !== 'region')"
        :label="translate(field.labelKey)"
        :hint="field.hintKey ? translate(field.hintKey) : ''"
        :error="errors[field.key]"
        :class="field.wide ? 'sm:col-span-2' : ''"
      >
        <input
          :id="id"
          v-model.trim="storage[field.key]"
          class="input font-mono"
          autocapitalize="off"
          autocomplete="off"
          spellcheck="false"
          :placeholder="field.placeholder"
          :aria-invalid="isInvalid"
          :aria-describedby="describedBy"
        >
      </FormField>
      <div>
        <PasswordField
          :id="secretId"
          v-model="storage.secretKey"
          :label="translate('setup.secretKey')"
          autocomplete="off"
          :error="errors.secretKey"
        />
        <p
          v-if="isSecretKept"
          class="hint"
        >
          {{ translate('setup.secretKept') }}
        </p>
      </div>
      <div class="sm:col-span-2">
        <SettingSwitch
          v-model="storage.forcePathStyle"
          :label="translate('setup.pathStyle')"
        />
      </div>
    </template>
    <FormField
      v-else
      v-slot="{ id, describedBy, isInvalid }"
      required
      :label="translate('setup.directory')"
      :error="errors.directory"
      class="sm:col-span-2"
    >
      <input
        :id="id"
        v-model.trim="storage.directory"
        class="input font-mono"
        autocapitalize="off"
        spellcheck="false"
        placeholder="/data/files/storage"
        :aria-invalid="isInvalid"
        :aria-describedby="describedBy"
      >
    </FormField>
  </div>
</template>
