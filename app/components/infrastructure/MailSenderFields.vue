<script setup lang="ts">
import type { MailSettingsValues } from '~/composables/mail-settings-form'
import { useI18n } from '~/composables/i18n'

/**
 * Sender name and address (independent of the domain people use) and the "view in browser" link: on by default,
 * at the site's own address unless another one is written.
 */
const props = defineProps<{ values: MailSettingsValues, defaultFromAddress: string, siteOrigin: string, fieldErrors: Record<string, string> }>()
const { translate } = useI18n()
const form = toRef(props, 'values')
const fieldIds = { fromName: useId(), fromAddress: useId(), webView: useId() }
const defaultDomain = computed(() => props.defaultFromAddress.split('@')[1] ?? '')
</script>

<template>
  <div>
    <label
      :for="fieldIds.fromName"
      class="label"
    >{{ translate('admin.mail.fromName') }}<RequiredMark :is-required="true" /></label>
    <input
      :id="fieldIds.fromName"
      v-model="form.fromName"
      class="input"
      maxlength="80"
      :aria-invalid="!!fieldErrors.fromName"
      :aria-describedby="fieldErrors.fromName ? `${fieldIds.fromName}-error` : undefined"
    >
    <FieldError
      :id="`${fieldIds.fromName}-error`"
      :message="fieldErrors.fromName"
    />
  </div>
  <div>
    <label
      :for="fieldIds.fromAddress"
      class="label"
    >{{ translate('admin.mail.fromAddress') }}<RequiredMark :is-required="false" /></label>
    <input
      :id="fieldIds.fromAddress"
      v-model="form.fromAddress"
      class="input"
      type="email"
      autocapitalize="off"
      :placeholder="defaultFromAddress"
      :aria-invalid="!!fieldErrors.fromAddress"
      :aria-describedby="fieldErrors.fromAddress ? `${fieldIds.fromAddress}-error` : undefined"
    >
    <p class="hint">
      {{ translate('admin.mail.fromHint', { host: defaultDomain }) }}
    </p>
    <FieldError
      :id="`${fieldIds.fromAddress}-error`"
      :message="fieldErrors.fromAddress"
    />
  </div>
  <SettingSwitch
    v-model="form.webViewEnabled"
    class="sm:col-span-2"
    :label="translate('admin.mail.webViewSwitch')"
    :hint="translate('admin.mail.webViewSwitchHint')"
  />
  <div
    v-if="form.webViewEnabled"
    class="sm:col-span-2"
  >
    <label
      :for="fieldIds.webView"
      class="label"
    >{{ translate('admin.mail.webView') }}<RequiredMark :is-required="false" /></label>
    <input
      :id="fieldIds.webView"
      v-model="form.webViewBaseUrl"
      class="input"
      type="url"
      inputmode="url"
      autocapitalize="off"
      :placeholder="siteOrigin || 'https://navidad.example.com'"
      :aria-invalid="!!fieldErrors.webViewBaseUrl"
      :aria-describedby="fieldErrors.webViewBaseUrl ? `${fieldIds.webView}-error` : undefined"
    >
    <p class="hint">
      {{ translate('admin.mail.webViewHint', { origin: siteOrigin }) }}
    </p>
    <FieldError
      :id="`${fieldIds.webView}-error`"
      :message="fieldErrors.webViewBaseUrl"
    />
  </div>
</template>
