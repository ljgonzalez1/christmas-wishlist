<script setup lang="ts">
import type { SiteSettingsValues } from '~/composables/site-settings-form'
import { useI18n } from '~/composables/i18n'

/** The "Install app" entries and the floating notice, each on or off. */
const props = defineProps<{ values: SiteSettingsValues }>()
const { translate } = useI18n()
const form = toRef(props, 'values')
</script>

<template>
  <fieldset>
    <legend class="mb-1 text-sm font-bold uppercase tracking-wide text-muted">
      {{ translate('admin.settings.installTitle') }}
    </legend>
    <div class="grid gap-2 lg:grid-cols-2">
      <SettingSwitch
        v-model="form.installButton"
        :label="translate('admin.settings.installButton')"
        :hint="translate('admin.settings.installButtonHint')"
      />
      <SettingSwitch
        v-model="form.installNotice"
        :label="translate('admin.settings.installNotice')"
        :hint="translate('admin.settings.installNoticeHint')"
      />
    </div>
  </fieldset>
</template>
