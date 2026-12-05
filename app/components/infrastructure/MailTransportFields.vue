<script setup lang="ts">
import type { MailSettingsView } from '#shared/contracts/admin'
import { MAIL_TRANSPORTS } from '#shared/constants/mail'
import type { MailSettingsValues } from '~/composables/mail-settings-form'
import { useI18n } from '~/composables/i18n'
import { detectMailProvider, MAIL_PRESETS, MAIL_PROVIDERS, type MailProvider } from '~/utils/mail-presets'

/**
 * The transport and its own fields. A provider fills in its server, ports and security (still editable); any other
 * server works with "custom". Stored secrets are never shown.
 */
const props = defineProps<{
  values: MailSettingsValues
  stored: Pick<MailSettingsView, 'hasPassword' | 'hasApiKey'> | null | undefined
  fieldErrors: Record<string, string>
}>()
const { translate } = useI18n()
const form = toRef(props, 'values')
const fieldIds = { transport: useId(), provider: useId(), host: useId(), security: useId(), user: useId(), password: useId(), apiKey: useId() }
const SECURITY_OPTIONS = [
  { value: 'starttls', labelKey: 'admin.mail.securityStarttls' },
  { value: 'tls', labelKey: 'admin.mail.securityTls' },
  { value: 'none', labelKey: 'admin.mail.securityNone' },
] as const
const provider = ref<MailProvider>(detectMailProvider(form.value.host))

function applyProvider(): void {
  const preset = MAIL_PRESETS[provider.value]
  const [firstPort] = preset.ports
  if (preset.host) form.value.host = preset.host
  if (preset.user) form.value.user = preset.user
  if (firstPort) Object.assign(form.value, { port: firstPort.port, security: firstPort.security })
}
</script>

<template>
  <div class="sm:col-span-2">
    <label
      :for="fieldIds.transport"
      class="label"
    >{{ translate('admin.mail.transport') }}<RequiredMark :is-required="true" /></label>
    <select
      :id="fieldIds.transport"
      v-model="form.transport"
      class="input"
    >
      <option
        v-for="transport in MAIL_TRANSPORTS"
        :key="transport"
        :value="transport"
      >
        {{ translate(`admin.mail.transports.${transport}`) }}
      </option>
    </select>
  </div>
  <template v-if="form.transport === 'smtp'">
    <div>
      <label
        :for="fieldIds.provider"
        class="label"
      >{{ translate('setup.provider') }}<RequiredMark :is-required="true" /></label>
      <select
        :id="fieldIds.provider"
        v-model="provider"
        class="input"
        @change="applyProvider"
      >
        <option
          v-for="providerOption in MAIL_PROVIDERS"
          :key="providerOption"
          :value="providerOption"
        >
          {{ translate(`setup.provider_${providerOption}`) }}
        </option>
      </select>
    </div>
    <div>
      <label
        :for="fieldIds.host"
        class="label"
      >{{ translate('admin.mail.host') }}<RequiredMark :is-required="true" /></label>
      <input
        :id="fieldIds.host"
        v-model.trim="form.host"
        class="input font-mono"
        autocapitalize="off"
        spellcheck="false"
        placeholder="mail.smtp2go.com"
        :aria-invalid="!!fieldErrors.host"
        :aria-describedby="fieldErrors.host ? `${fieldIds.host}-error` : undefined"
      >
      <FieldError
        :id="`${fieldIds.host}-error`"
        :message="fieldErrors.host"
      />
    </div>
    <MailPortField
      v-model="form.port"
      v-model:security="form.security"
      :options="MAIL_PRESETS[provider].ports"
      :error="fieldErrors.port"
    />
    <div>
      <label
        :for="fieldIds.security"
        class="label"
      >{{ translate('admin.mail.security') }}<RequiredMark :is-required="true" /></label>
      <select
        :id="fieldIds.security"
        v-model="form.security"
        class="input"
      >
        <option
          v-for="securityOption in SECURITY_OPTIONS"
          :key="securityOption.value"
          :value="securityOption.value"
        >
          {{ translate(securityOption.labelKey) }}
        </option>
      </select>
    </div>
    <div>
      <label
        :for="fieldIds.user"
        class="label"
      >{{ translate('admin.mail.user') }}<RequiredMark :is-required="false" /></label>
      <input
        :id="fieldIds.user"
        v-model="form.user"
        class="input"
        autocomplete="off"
        autocapitalize="off"
        spellcheck="false"
        :aria-describedby="`${fieldIds.user}-hint`"
      >
      <p
        :id="`${fieldIds.user}-hint`"
        class="hint"
      >
        {{ translate('setup.smtpUserHint') }}
      </p>
    </div>
    <PasswordField
      :id="fieldIds.password"
      v-model="form.password"
      optional
      :label="translate('admin.mail.password')"
      autocomplete="new-password"
    />
    <p class="hint sm:col-span-2">
      {{ stored?.hasPassword ? translate('admin.mail.passwordKeep') : translate('setup.smtpPasswordHint') }}
    </p>
  </template>
  <div
    v-if="form.transport === 'smtp2go-api'"
    class="sm:col-span-2"
  >
    <PasswordField
      :id="fieldIds.apiKey"
      v-model="form.apiKey"
      :optional="!!stored?.hasApiKey"
      :label="translate('admin.mail.apiKey')"
      autocomplete="new-password"
    />
    <p
      v-if="stored?.hasApiKey"
      class="hint"
    >
      {{ translate('admin.mail.passwordKeep') }}
    </p>
  </div>
</template>
