<script setup lang="ts">
import { useI18n } from '~/composables/i18n'
import { useSessionState } from '~/composables/session-state'
import { useSiteSettings } from '~/composables/site-settings'

const settings = useSiteSettings()
const session = useSessionState()
const { translate } = useI18n()
</script>

<template>
  <div
    v-if="settings.maintenance && session.impersonator"
    class="container-app mt-2 sm:mt-3"
  >
    <p
      role="note"
      class="glass-soft border-warn/40 bg-warn/10 px-3 py-1.5 text-sm font-semibold sm:px-4 sm:py-2"
    >
      {{ translate('maintenance.banner') }}
    </p>
  </div>
  <div
    v-if="settings.announcement"
    class="container-app mt-2 sm:mt-3"
  >
    <p
      role="note"
      class="glass px-3 py-2 text-sm font-semibold sm:px-4 sm:py-2.5 sm:text-base"
    >
      📣 {{ settings.announcement }}
    </p>
  </div>
</template>
