<script setup lang="ts">
import { useI18n } from '~/composables/i18n'
import type { SiteSettingsValues } from '~/composables/site-settings-form'

/** The "Accounts" group (16.10.1): how people join, the e-mail code, how long a session lasts, and what is asked. */
const props = defineProps<{ values: SiteSettingsValues }>()
const { translate } = useI18n()
const form = toRef(props, 'values')
</script>

<template>
  <div class="grid gap-3 sm:gap-4">
    <fieldset class="grid gap-2">
      <legend class="mb-1 text-sm font-bold uppercase tracking-wide text-muted">
        {{ translate('admin.settings.registrationTitle') }}
      </legend>
      <RegistrationModePicker v-model="form.registrationMode" />
      <SettingSwitch
        v-model="form.requireEmailCode"
        :label="translate('admin.settings.requireEmailCode')"
        :hint="translate('admin.settings.requireEmailCodeHint')"
        :disabled="form.registrationMode === 'admin'"
      />
      <SessionDaysField v-model="form.sessionDays" />
    </fieldset>
    <AccountFieldsEditor :account="form.accountRequiredFields" />
  </div>
</template>
