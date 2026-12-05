<script setup lang="ts">
import { useI18n } from '~/composables/i18n'
import type { SiteSettingsValues } from '~/composables/site-settings-form'

/** The "Privacy" group (16.10.1): what owners learn about their gifts, revealing givers, the claimed section, releasing. */
const props = defineProps<{ values: SiteSettingsValues }>()
const { translate } = useI18n()
const form = toRef(props, 'values')
</script>

<template>
  <div class="grid gap-2 lg:grid-cols-2">
    <SettingSwitch
      v-model="form.ownersSeeClaims"
      :label="translate('admin.settings.ownersSeeClaims')"
      :hint="translate('admin.settings.ownersSeeClaimsHint')"
    />
    <SettingSwitch
      v-model="form.ownersSeeGivers"
      :label="translate('admin.settings.ownersSeeGivers')"
      :hint="translate('admin.settings.ownersSeeGiversHint')"
    />
    <SettingSwitch
      v-model="form.allowGiverReveal"
      :label="translate('admin.settings.allowReveal')"
      :hint="translate('admin.settings.allowRevealHint')"
      :disabled="form.ownersSeeGivers"
    />
    <SettingSwitch
      v-model="form.showClaimedSection"
      :label="translate('admin.settings.showClaimedSection')"
      :hint="translate('admin.settings.showClaimedSectionHint')"
    />
    <SettingSwitch
      v-model="form.allowRelease"
      :label="translate('admin.settings.allowRelease')"
      :hint="translate('admin.settings.allowReleaseHint')"
    />
  </div>
</template>
