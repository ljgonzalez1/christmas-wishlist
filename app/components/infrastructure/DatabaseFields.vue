<script setup lang="ts">
import { DATABASE_SSL_MODES, type DatabaseConnection } from '#shared/contracts/infrastructure'
import { useI18n } from '~/composables/i18n'
import { generateRandomKey } from '~/composables/setup-values'

/** PostgreSQL connection, edited in place; optionally a new password to set on the server as well. */
const props = withDefaults(defineProps<{ values: DatabaseConnection, errors: Record<string, string>, isPasswordKept?: boolean }>(), { isPasswordKept: false })
const connection = toRef(props, 'values')
const changePassword = defineModel<boolean>('changePassword', { required: true })
const newPassword = defineModel<string>('newPassword', { required: true })
const { translate } = useI18n()
const ids = { password: useId(), newPassword: useId() }
const TEXT_FIELDS = [
  { key: 'host', labelKey: 'setup.host' },
  { key: 'name', labelKey: 'setup.databaseName' },
  { key: 'user', labelKey: 'setup.user' },
] as const
</script>

<template>
  <div class="grid gap-3 sm:grid-cols-[1fr_8rem]">
    <FormField
      v-for="field in TEXT_FIELDS"
      :key="field.key"
      v-slot="{ id, describedBy, isInvalid }"
      required
      :label="translate(field.labelKey)"
      :error="errors[field.key]"
      :class="field.key === 'host' ? '' : 'sm:col-span-2'"
    >
      <input
        :id="id"
        v-model.trim="connection[field.key]"
        class="input font-mono"
        autocapitalize="off"
        autocomplete="off"
        spellcheck="false"
        :aria-invalid="isInvalid"
        :aria-describedby="describedBy"
      >
    </FormField>
    <FormField
      v-slot="{ id, describedBy, isInvalid }"
      required
      :label="translate('setup.port')"
      :error="errors.port"
      class="sm:row-start-1 sm:col-start-2"
    >
      <input
        :id="id"
        v-model.number="connection.port"
        class="input font-mono"
        type="number"
        inputmode="numeric"
        min="1"
        max="65535"
        :aria-invalid="isInvalid"
        :aria-describedby="describedBy"
      >
    </FormField>
    <div class="sm:col-span-2">
      <PasswordField
        :id="ids.password"
        v-model="connection.password"
        :optional="isPasswordKept"
        :label="translate('setup.password')"
        autocomplete="off"
        :error="errors.password"
      />
      <p
        v-if="isPasswordKept"
        class="hint"
      >
        {{ translate('setup.secretKept') }}
      </p>
    </div>
    <FormField
      v-slot="{ id }"
      required
      :label="translate('setup.ssl')"
      class="sm:col-span-2"
    >
      <select
        :id="id"
        v-model="connection.ssl"
        class="input"
      >
        <option
          v-for="mode in DATABASE_SSL_MODES"
          :key="mode"
          :value="mode"
        >
          {{ translate(`setup.ssl_${mode}`) }}
        </option>
      </select>
    </FormField>
    <div class="grid gap-2 sm:col-span-2">
      <SettingSwitch
        v-model="changePassword"
        :label="translate('setup.changePassword')"
      />
      <template v-if="changePassword">
        <PasswordField
          :id="ids.newPassword"
          v-model="newPassword"
          :label="translate('setup.newPassword')"
          autocomplete="new-password"
          :error="errors.newPassword"
        />
        <button
          type="button"
          class="btn btn-ghost btn-sm justify-self-start"
          @click="newPassword = generateRandomKey()"
        >
          {{ translate('setup.generateRandom') }}
        </button>
      </template>
    </div>
  </div>
</template>
