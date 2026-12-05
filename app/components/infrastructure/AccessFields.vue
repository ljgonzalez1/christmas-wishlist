<script setup lang="ts">
import type { AccessSettings } from '#shared/contracts/infrastructure'
import { useI18n } from '~/composables/i18n'

/** Who joins, whether claims can be taken back, privacy switches and the session length (edited in place). */
const props = defineProps<{ values: AccessSettings }>()
const access = toRef(props, 'values')
const { translate } = useI18n()
</script>

<template>
  <div class="grid gap-4">
    <RegistrationModePicker v-model="access.registrationMode" />
    <div class="grid gap-2">
      <SettingSwitch
        v-model="access.allowRelease"
        :label="translate('setup.allowRelease')"
        :hint="translate('admin.settings.allowReleaseHint')"
      />
      <SettingSwitch
        v-model="access.requireEmailCode"
        :label="translate('setup.requireEmailCode')"
        :disabled="access.registrationMode === 'admin'"
      />
      <SettingSwitch
        v-model="access.showClaimedSection"
        :label="translate('setup.showClaimedSection')"
        :hint="translate('admin.settings.showClaimedSectionHint')"
      />
      <SettingSwitch
        v-model="access.ownersSeeClaims"
        :label="translate('setup.ownersSeeClaims')"
      />
      <SettingSwitch
        v-model="access.allowGiverReveal"
        :label="translate('setup.allowGiverReveal')"
      />
    </div>
    <SessionDaysField v-model="access.sessionDays" />
  </div>
</template>
