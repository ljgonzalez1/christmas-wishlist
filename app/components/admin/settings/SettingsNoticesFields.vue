<script setup lang="ts">
import { useI18n } from '~/composables/i18n'
import type { SiteSettingsValues } from '~/composables/site-settings-form'

/** The "Notices and app" group (16.10.1): push notifications and the invitations to install the app. */
const props = defineProps<{ values: SiteSettingsValues }>()
const { translate } = useI18n()
const form = toRef(props, 'values')
</script>

<template>
  <div class="grid gap-3 sm:gap-4">
    <fieldset class="grid gap-2">
      <legend class="mb-1 text-sm font-bold uppercase tracking-wide text-muted">
        {{ translate('admin.settings.pushTitle') }}
      </legend>
      <SettingSwitch
        v-model="form.pushEnabled"
        :label="translate('admin.settings.pushEnabled')"
        :hint="translate('admin.settings.pushEnabledHint')"
      />
    </fieldset>
    <InstallSettingsFields :values="form" />
  </div>
</template>
